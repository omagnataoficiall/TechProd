import express from 'express';
import { createServer as createViteServer } from 'vite';
import admin from 'firebase-admin';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Firebase Lazy Initialization
let db: admin.firestore.Firestore | null = null;

function getDb() {
  if (!db) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey) {
      console.warn('Firebase environment variables are missing. Falling back to mock mode or failing on request.');
      return null;
    }

    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
    db = admin.firestore();
  }
  return db;
}

const app = express();
app.use(express.json());

// Auth API
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const firestore = getDb();
  
  // Hardcoded fallback for initial setup/demo
  if (username === 'admin' && password === 'admin123') {
    return res.json({ id: 'admin-id-001', username: 'admin', role: 'admin' });
  }

  if (!firestore) {
    return res.status(500).json({ 
      error: 'Firebase não configurado corretamente. Verifique as variáveis de ambiente no AI Studio. Use admin / admin123 para entrar agora.' 
    });
  }

  try {
    const userSnapshot = await firestore.collection('users')
      .where('username', '==', username)
      .where('password', '==', password)
      .limit(1)
      .get();

    if (!userSnapshot.empty) {
      const userDoc = userSnapshot.docs[0];
      const userData = userDoc.data();
      
      // Check if it's first access (password == login_tecnico)
      const mustChangePassword = userData.password === userData.login_tecnico && userData.role === 'tech';
      
      res.json({ 
        id: userDoc.id, 
        ...userData,
        mustChangePassword
      });
    } else {
      res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erro ao consultar o banco de dados: ' + (err as Error).message });
  }
});

app.post('/api/change-password', async (req, res) => {
  const { userId, newPassword } = req.body;
  const firestore = getDb();
  if (!firestore) return res.status(500).json({ error: 'Firebase não configurado' });

  try {
    await firestore.collection('users').doc(userId).update({
      password: newPassword
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Production API
app.get('/api/production', async (req, res) => {
  const { userId, role } = req.query;
  const firestore = getDb();
  
  if (!firestore) return res.json([]);

  try {
    let query: admin.firestore.Query = firestore.collection('production');
    
    if (role !== 'admin') {
      query = query.where('user_id', '==', userId);
    } else if (userId) {
      query = query.where('user_id', '==', userId);
    }

    const snapshot = await query.get();
    const rows = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/production', async (req, res) => {
  const { id, user_id, date, category, quantity, requesterRole } = req.body;
  const firestore = getDb();
  
  if (!firestore) return res.status(500).json({ error: 'Firebase não configurado' });

  if (requesterRole !== 'admin') {
    return res.status(403).json({ error: 'Apenas administradores podem salvar dados.' });
  }

  try {
    await firestore.collection('production').doc(id).set({
      user_id,
      date,
      category,
      quantity
    }, { merge: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Delete production
app.delete('/api/production/:id', async (req, res) => {
  const { requesterRole } = req.body;
  const firestore = getDb();
  
  if (!firestore) return res.status(500).json({ error: 'Firebase não configurado' });

  if (requesterRole !== 'admin') {
    return res.status(403).json({ error: 'Apenas administradores podem excluir dados.' });
  }
  
  try {
    await firestore.collection('production').doc(req.params.id).delete();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Users API (Admin only)
app.get('/api/users', async (req, res) => {
  const firestore = getDb();
  if (!firestore) return res.json([]);

  try {
    const snapshot = await firestore.collection('users').where('role', '==', 'tech').get();
    const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/users/bulk', async (req, res) => {
  const { users, requesterRole } = req.body;
  const firestore = getDb();
  
  if (!firestore) return res.status(500).json({ error: 'Firebase não configurado' });
  if (requesterRole !== 'admin') return res.status(403).json({ error: 'Não autorizado' });

  try {
    const batch = firestore.batch();
    let count = 0;

    for (const user of users) {
      const { username, login_tecnico } = user;
      
      // Check if user exists by login_tecnico (matricula)
      const existing = await firestore.collection('users').where('login_tecnico', '==', login_tecnico).get();
      
      if (existing.empty) {
        const id = Math.random().toString(36).substring(2, 15);
        const userRef = firestore.collection('users').doc(id);
        batch.set(userRef, {
          username,
          login_tecnico,
          password: login_tecnico, // Initial password is the matricula
          role: 'tech'
        });
        count++;
      }
    }

    if (count > 0) {
      await batch.commit();
    }
    
    res.json({ success: true, count });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
