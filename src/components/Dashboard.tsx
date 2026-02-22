import React, { useState, useMemo, useEffect } from 'react';
import { format, isSameDay } from 'date-fns';
import { 
  LayoutDashboard, 
  Calendar as CalendarIcon, 
  TrendingUp, 
  LogOut, 
  Wrench, 
  MapPin, 
  Layers, 
  AlertCircle, 
  CheckCircle2,
  BarChart3,
  Users,
  Save,
  Loader2,
  Plus,
  FileUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Calendar from './Calendar';
import ProductionColumn from './ProductionColumn';
import { ServiceCategory, ProductionEntry, getCycleFromDate, getCycleRange, User } from '../types';
import { CATEGORIES, cn } from '../utils';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

import * as XLSX from 'xlsx';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

export default function Dashboard({ user, onLogout }: DashboardProps) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [entries, setEntries] = useState<ProductionEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'production' | 'stats' | 'users'>('production');
  const [techs, setTechs] = useState<User[]>([]);
  const [selectedTechId, setSelectedTechId] = useState<string>(user.role === 'tech' ? user.id : '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // User management state
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newLoginTecnico, setNewLoginTecnico] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Fetch data
  const fetchUsers = async () => {
    if (user.role !== 'admin') return;
    try {
      const usersRes = await fetch('/api/users');
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setTechs(usersData);
        if (!selectedTechId && usersData.length > 0) {
          setSelectedTechId(usersData[0].id);
        }
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/production?userId=${selectedTechId}&role=${user.role}`);
        if (res.ok) {
          const data = await res.json();
          setEntries(data);
        }
        
        await fetchUsers();
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedTechId, user.role]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newPassword) return;

    setIsCreatingUser(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername,
          password: newPassword,
          login_tecnico: newLoginTecnico,
          role: 'tech',
          requesterRole: user.role
        })
      });

      if (res.ok) {
        await fetchUsers();
        setNewUsername('');
        setNewPassword('');
        setNewLoginTecnico('');
        alert('Usuário criado com sucesso!');
      } else {
        const data = await res.json();
        alert('Erro: ' + data.error);
      }
    } catch (err) {
      alert('Erro ao criar usuário');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const currentCycle = useMemo(() => getCycleFromDate(selectedDate), [selectedDate]);
  const cycleRange = useMemo(() => getCycleRange(selectedDate, currentCycle), [selectedDate, currentCycle]);

  const cycleData = useMemo(() => {
    return entries.filter(e => {
      const d = new Date(e.date);
      return d >= cycleRange.start && d <= cycleRange.end;
    });
  }, [entries, cycleRange]);

  const dailyCycleData = useMemo(() => {
    const days: { date: string; total: number }[] = [];
    let current = new Date(cycleRange.start);
    while (current <= cycleRange.end && current <= new Date()) {
      const dayTotal = entries
        .filter(e => isSameDay(new Date(e.date), current))
        .reduce((sum, e) => sum + e.quantity, 0);
      
      days.push({
        date: format(current, 'dd/MM'),
        total: dayTotal
      });
      current.setDate(current.getDate() + 1);
    }
    return days;
  }, [entries, cycleRange]);

  const dayEntries = useMemo(() => {
    return entries.filter(e => isSameDay(new Date(e.date), selectedDate));
  }, [entries, selectedDate]);

  const getCountForCategory = (category: ServiceCategory) => {
    return dayEntries
      .filter(e => e.category === category)
      .reduce((sum, e) => sum + e.quantity, 0);
  };

  const handleUpdateCount = (category: ServiceCategory, delta: number) => {
    if (user.role !== 'admin') return; // Only admin can edit

    const existingIndex = entries.findIndex(e => 
      isSameDay(new Date(e.date), selectedDate) && e.category === category
    );

    const newEntries = [...entries];
    if (existingIndex >= 0) {
      const newQty = Math.max(0, newEntries[existingIndex].quantity + delta);
      if (newQty === 0) {
        newEntries.splice(existingIndex, 1);
      } else {
        newEntries[existingIndex].quantity = newQty;
      }
    } else if (delta > 0) {
      const newEntry: ProductionEntry = {
        id: crypto.randomUUID(),
        date: selectedDate.toISOString(),
        category,
        quantity: delta
      };
      newEntries.push(newEntry);
    }
    setEntries(newEntries);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      console.log('Arquivo lido com sucesso, iniciando processamento XLSX...');
      try {
        const data = evt.target?.result;
        if (!data) {
          alert('Erro: Falha ao ler o conteúdo do arquivo.');
          return;
        }

        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        if (!workbook.SheetNames.length) {
          alert('Erro: O arquivo não possui planilhas.');
          return;
        }

        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        console.log('Linhas extraídas:', jsonData.length);

        if (jsonData.length === 0) {
          alert('A planilha parece estar vazia ou não possui o formato esperado.');
          return;
        }

        const newEntries: ProductionEntry[] = [...entries];
        let importedCount = 0;
        const uniqueUsers = new Map<string, string>();

        // 1. Identify all users in the sheet
        jsonData.forEach((row: any) => {
          const rowLogin = String(row.Login_tecnico || row.login_tecnico || row.MATRICULA || row.Matricula || row['Login técnico'] || '').trim();
          const rowRecurso = String(row.Recurso || row.recurso || row.NOME || row.Nome || row['Nome do técnico'] || '').trim();
          
          if (rowLogin && rowRecurso) {
            uniqueUsers.set(rowLogin, rowRecurso);
          }
        });

        console.log('Colaboradores únicos encontrados:', uniqueUsers.size);

        // 2. Bulk register users if Admin
        if (uniqueUsers.size > 0 && user.role === 'admin') {
          const usersToRegister = Array.from(uniqueUsers.entries()).map(([login, name]) => ({
            username: name,
            login_tecnico: login
          }));
          
          fetch('/api/users/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              users: usersToRegister,
              requesterRole: user.role
            })
          }).then(res => res.json())
            .then(data => {
              if (data.count > 0) {
                console.log(`${data.count} novos colaboradores cadastrados.`);
                fetchUsers(); 
              }
            }).catch(err => console.error('Erro ao registrar usuários:', err));
        }

        // 3. Process production for the selected tech (if any)
        const selectedTech = techs.find(t => t.id === selectedTechId) || (user.id === selectedTechId ? user : null);
        
        if (selectedTech?.login_tecnico) {
          jsonData.forEach((row: any) => {
            const rowLogin = String(row.Login_tecnico || row.login_tecnico || row.MATRICULA || row.Matricula || row['Login técnico'] || '').trim();
            
            if (rowLogin !== selectedTech.login_tecnico) return;

            const rowDate = row['Data de agenda para execução'] || row.Data || row.date || row.DATA || row['Data Agenda'];
            const rowType = String(row['Tipo de serviço'] || row.tipo_servico || row.TIPO || row.Serviço || '').trim().toLowerCase();
            const rowStatus = String(row.Status || row.status || row.STATUS || '').trim().toLowerCase();

            if (rowDate && rowType && rowStatus) {
              let category: ServiceCategory | null = null;

              const isConcluido = rowStatus === 'concluida' || rowStatus === 'concluída' || rowStatus === 'concluido' || rowStatus === 'concluído';
              const isNaoConcluido = rowStatus.includes('não concluida') || rowStatus.includes('não concluída') || rowStatus.includes('aberto');

              if (isConcluido) {
                if (rowType.includes('instalação') || rowType.includes('instalacao')) {
                  category = ServiceCategory.INSTALACAO;
                } else if (rowType.includes('mudança') || rowType.includes('mudanca')) {
                  category = ServiceCategory.MUDANCA_ENDERECO;
                } else if (rowType.includes('reinstalação') || rowType.includes('reinstalacao')) {
                  category = ServiceCategory.SERVICOS_DIVERSOS;
                } else if (rowType.includes('defeito')) {
                  category = ServiceCategory.DEFEITO;
                }
              } else if (isNaoConcluido) {
                if (rowType.includes('defeito')) {
                  category = ServiceCategory.DEFEITO_NAO_CONCLUIDO;
                }
              }

              if (category) {
                let dateObj: Date;
                if (rowDate instanceof Date) {
                  dateObj = rowDate;
                } else if (typeof rowDate === 'number') {
                  dateObj = XLSX.SSF.parse_date_code(rowDate) as any;
                  dateObj = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
                } else {
                  dateObj = new Date(rowDate);
                }

                if (!isNaN(dateObj.getTime())) {
                  newEntries.push({
                    id: Math.random().toString(36).substring(2, 15),
                    date: dateObj.toISOString(),
                    category,
                    quantity: 1
                  });
                  importedCount++;
                }
              }
            }
          });

          setEntries(newEntries);
          alert(`Sucesso! ${importedCount} registros de produção identificados para ${selectedTech.username}.\n\n${uniqueUsers.size} colaboradores sincronizados no total.\n\nClique em "Salvar Produção" para confirmar.`);
        } else {
          alert(`Planilha processada com sucesso!\n\n${uniqueUsers.size} colaboradores identificados e sincronizados.\n\nPara importar dados de produção, selecione um técnico na lista à esquerda antes de importar.`);
        }
      } catch (err) {
        console.error('Erro no processamento:', err);
        alert('Erro ao processar planilha: ' + (err as Error).message);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const saveProduction = async () => {
    if (user.role !== 'admin' || !selectedTechId) return;
    
    setSaving(true);
    try {
      // For simplicity, we send all entries for the selected day
      const dayData = entries.filter(e => isSameDay(new Date(e.date), selectedDate));
      
      // If day is empty, we might need to handle deletions (omitted for brevity)
      for (const entry of dayData) {
        await fetch('/api/production', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...entry,
            user_id: selectedTechId,
            requesterRole: user.role
          })
        });
      }
      alert('Produção salva com sucesso!');
    } catch (err) {
      alert('Erro ao salvar produção');
    } finally {
      setSaving(false);
    }
  };

  const cycleStats = useMemo(() => {
    return CATEGORIES.map(cat => ({
      name: cat.label,
      total: cycleData
        .filter(e => e.category === cat.label)
        .reduce((sum, e) => sum + e.quantity, 0),
      color: cat.color
    }));
  }, [cycleData]);

  const totalCycleProduction = cycleStats.reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="min-h-screen bg-[#E4E3E0] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-black/5 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-brand-blue rounded-xl flex items-center justify-center shadow-md shadow-brand-blue/20">
            <Wrench className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-none">TechProd</h1>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">
              {user.role === 'admin' ? 'Painel Administrativo' : 'Dashboard do Técnico'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-xs font-bold text-gray-900">{user.username}</span>
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-tight",
              user.role === 'admin' ? "text-blue-500" : "text-emerald-500"
            )}>
              {user.role === 'admin' ? 'Administrador' : 'Colaborador'}
            </span>
          </div>
          <button 
            onClick={onLogout}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-red-500"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 max-w-[1600px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar / Controls */}
        <div className="lg:col-span-3 space-y-6">
          {user.role === 'admin' && (
            <div className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-4 flex items-center gap-2">
                <Users size={12} /> Selecionar Colaborador
              </h3>
              <select 
                value={selectedTechId}
                onChange={(e) => setSelectedTechId(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:border-brand-blue outline-none text-sm bg-gray-50"
              >
                <option value="">Selecione um técnico</option>
                {techs.map(t => (
                  <option key={t.id} value={t.id}>{t.username}</option>
                ))}
              </select>
            </div>
          )}

          <Calendar 
            selectedDate={selectedDate} 
            onDateSelect={setSelectedDate}
            productionDays={entries.map(e => e.date)}
          />

          <div className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2 flex items-center gap-2">
              <TrendingUp size={12} /> Resumo do Ciclo {currentCycle}
            </h3>
            <p className="text-[10px] text-gray-400 mb-4 font-medium italic">
              {format(cycleRange.start, 'dd/MM')} até {format(cycleRange.end, 'dd/MM')}
            </p>
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="text-3xl font-black tracking-tighter text-gray-900">{totalCycleProduction}</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-1">Total Produzido</div>
              </div>
              
              <div className="grid grid-cols-1 gap-2">
                {cycleStats.map(stat => (
                  <div key={stat.name} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-2">
                      <div className={cn("w-2 h-2 rounded-full", stat.color)} />
                      <span className="text-[11px] font-medium text-gray-600">{stat.name}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-900">{stat.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex bg-white p-1 rounded-xl border border-black/5 w-fit shadow-sm">
              <button 
                onClick={() => setActiveTab('production')}
                className={cn(
                  "px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2",
                  activeTab === 'production' ? "bg-brand-blue text-white shadow-md" : "text-gray-400 hover:text-gray-600"
                )}
              >
                <LayoutDashboard size={14} /> Produção
              </button>
              <button 
                onClick={() => setActiveTab('stats')}
                className={cn(
                  "px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2",
                  activeTab === 'stats' ? "bg-brand-blue text-white shadow-md" : "text-gray-400 hover:text-gray-600"
                )}
              >
                <BarChart3 size={14} /> Estatísticas
              </button>
              {user.role === 'admin' && (
                <button 
                  onClick={() => setActiveTab('users')}
                  className={cn(
                    "px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2",
                    activeTab === 'users' ? "bg-brand-blue text-white shadow-md" : "text-gray-400 hover:text-gray-600"
                  )}
                >
                  <Users size={14} /> Usuários
                </button>
              )}
            </div>

            {user.role === 'admin' && activeTab === 'production' && (
              <div className="flex gap-2">
                <label className="bg-white border border-black/10 text-gray-600 px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 hover:bg-gray-50 transition-all shadow-sm cursor-pointer active:scale-95">
                  <FileUp size={14} />
                  Importar Planilha
                  <input 
                    type="file" 
                    accept=".xlsx, .xls, .csv" 
                    className="hidden" 
                    onChange={handleFileUpload}
                  />
                </label>
                <button 
                  onClick={saveProduction}
                  disabled={saving || !selectedTechId}
                  className="bg-emerald-500 text-white px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 hover:bg-emerald-600 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Salvar Produção
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="animate-spin text-gray-400" size={32} />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {activeTab === 'production' ? (
                <motion.div 
                  key="prod"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4"
                >
                  <ProductionColumn 
                    title="Instalação"
                    count={getCountForCategory(ServiceCategory.INSTALACAO)}
                    onIncrement={() => handleUpdateCount(ServiceCategory.INSTALACAO, 1)}
                    onDecrement={() => handleUpdateCount(ServiceCategory.INSTALACAO, -1)}
                    colorClass="bg-blue-500"
                    icon={<Wrench size={16} />}
                  />
                  <ProductionColumn 
                    title="Mudança End."
                    count={getCountForCategory(ServiceCategory.MUDANCA_ENDERECO)}
                    onIncrement={() => handleUpdateCount(ServiceCategory.MUDANCA_ENDERECO, 1)}
                    onDecrement={() => handleUpdateCount(ServiceCategory.MUDANCA_ENDERECO, -1)}
                    colorClass="bg-purple-500"
                    icon={<MapPin size={16} />}
                  />
                  <ProductionColumn 
                    title="Serv. Diversos"
                    count={getCountForCategory(ServiceCategory.SERVICOS_DIVERSOS)}
                    onIncrement={() => handleUpdateCount(ServiceCategory.SERVICOS_DIVERSOS, 1)}
                    onDecrement={() => handleUpdateCount(ServiceCategory.SERVICOS_DIVERSOS, -1)}
                    colorClass="bg-emerald-500"
                    icon={<Layers size={16} />}
                  />
                  <ProductionColumn 
                    title="Defeito"
                    count={getCountForCategory(ServiceCategory.DEFEITO)}
                    onIncrement={() => handleUpdateCount(ServiceCategory.DEFEITO, 1)}
                    onDecrement={() => handleUpdateCount(ServiceCategory.DEFEITO, -1)}
                    colorClass="bg-orange-500"
                    icon={<AlertCircle size={16} />}
                  />
                  <ProductionColumn 
                    title="Def. Não Conc."
                    count={getCountForCategory(ServiceCategory.DEFEITO_NAO_CONCLUIDO)}
                    onIncrement={() => handleUpdateCount(ServiceCategory.DEFEITO_NAO_CONCLUIDO, 1)}
                    onDecrement={() => handleUpdateCount(ServiceCategory.DEFEITO_NAO_CONCLUIDO, -1)}
                    colorClass="bg-red-500"
                    icon={<CheckCircle2 size={16} />}
                  />
                </motion.div>
              ) : activeTab === 'stats' ? (
                <motion.div 
                  key="stats"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-2xl border border-black/5 p-8 shadow-sm">
                    <div className="mb-8">
                      <h2 className="text-xl font-bold text-gray-900">Produção por Categoria</h2>
                      <p className="text-sm text-gray-400 italic">Total acumulado no Ciclo {currentCycle} ({format(cycleRange.start, 'dd/MM')} - {format(cycleRange.end, 'dd/MM')})</p>
                    </div>
                    
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={cycleStats} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                          <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 10, fontWeight: 'bold', fill: '#9ca3af' }}
                          />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                          <Tooltip 
                            cursor={{ fill: '#f9fafb' }}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Bar dataKey="total" radius={[6, 6, 0, 0]} barSize={40}>
                            {cycleStats.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color.replace('bg-', '#').replace('blue-500', '3b82f6').replace('purple-500', 'a855f7').replace('emerald-500', '10b981').replace('orange-500', 'f97316').replace('red-500', 'ef4444')} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-black/5 p-8 shadow-sm">
                    <div className="mb-8">
                      <h2 className="text-xl font-bold text-gray-900">Evolução Diária</h2>
                      <p className="text-sm text-gray-400 italic">Produção total por dia dentro do ciclo atual.</p>
                    </div>
                    
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dailyCycleData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 10, fontWeight: 'bold', fill: '#9ca3af' }}
                          />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                          <Tooltip 
                            cursor={{ fill: '#f9fafb' }}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Bar dataKey="total" fill="#141414" radius={[4, 4, 0, 0]} barSize={30} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="users"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="bg-white rounded-2xl border border-black/5 p-8 shadow-sm">
                    <h2 className="text-xl font-bold text-gray-900 mb-6">Cadastrar Novo Colaborador</h2>
                    <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Usuário</label>
                        <input 
                          type="text" 
                          value={newUsername}
                          onChange={(e) => setNewUsername(e.target.value)}
                          placeholder="Ex: joao.silva"
                          className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:border-brand-blue outline-none text-sm bg-gray-50"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Matrícula (Login_tecnico)</label>
                        <input 
                          type="text" 
                          value={newLoginTecnico}
                          onChange={(e) => setNewLoginTecnico(e.target.value)}
                          placeholder="Ex: T12345"
                          className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:border-brand-blue outline-none text-sm bg-gray-50"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Senha</label>
                        <input 
                          type="password" 
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:border-brand-blue outline-none text-sm bg-gray-50"
                          required
                        />
                      </div>
                      <button 
                        type="submit"
                        disabled={isCreatingUser}
                        className="bg-brand-blue text-white py-2 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-brand-dark transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {isCreatingUser ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                        Criar Usuário
                      </button>
                    </form>
                  </div>

                  <div className="bg-white rounded-2xl border border-black/5 p-8 shadow-sm">
                    <h2 className="text-xl font-bold text-gray-900 mb-6">Colaboradores Cadastrados</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {techs.map(t => (
                        <div key={t.id} className="p-4 border border-gray-100 rounded-xl bg-gray-50 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-brand-blue/10 rounded-lg flex items-center justify-center">
                              <Users size={16} className="text-brand-blue" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-gray-900">{t.username}</p>
                              <p className="text-[10px] text-gray-400 uppercase font-bold">Matrícula: {t.login_tecnico || 'N/A'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {techs.length === 0 && (
                        <p className="text-sm text-gray-400 italic col-span-full text-center py-8">Nenhum colaborador cadastrado.</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </main>

      {/* Footer Info */}
      <footer className="p-6 text-center">
        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-[0.3em]">
          © 2024 TechProd Systems • Versão 2.4.0
        </p>
      </footer>
    </div>
  );
}
