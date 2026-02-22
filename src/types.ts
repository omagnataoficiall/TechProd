import { format } from 'date-fns';

export enum ServiceCategory {
  INSTALACAO = 'Instalação',
  MUDANCA_ENDERECO = 'Mudança de Endereço',
  SERVICOS_DIVERSOS = 'Serviços Diversos',
  DEFEITO = 'Defeito',
  DEFEITO_NAO_CONCLUIDO = 'Defeito Não Concluído'
}

export interface ProductionEntry {
  id: string;
  date: string; // ISO string
  category: ServiceCategory;
  quantity: number;
  notes?: string;
}

export interface User {
  id: string;
  username: string;
  login_tecnico?: string; // Matricula
  role: 'tech' | 'admin';
  mustChangePassword?: boolean;
}

export type Cycle = 1 | 2 | 3;

export function getCycleFromDate(date: Date): Cycle {
  const day = date.getDate();
  if (day <= 10) return 1;
  if (day <= 20) return 2;
  return 3;
}

export function getCycleRange(date: Date, cycle: Cycle): { start: Date; end: Date } {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  if (cycle === 1) {
    return {
      start: new Date(year, month, 1),
      end: new Date(year, month, 10, 23, 59, 59)
    };
  } else if (cycle === 2) {
    return {
      start: new Date(year, month, 11),
      end: new Date(year, month, 20, 23, 59, 59)
    };
  } else {
    return {
      start: new Date(year, month, 21),
      end: new Date(year, month + 1, 0, 23, 59, 59) // Last day of month
    };
  }
}
