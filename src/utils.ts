import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CATEGORIES = [
  { id: 'INSTALACAO', label: 'Instalação', color: 'bg-blue-500', border: 'border-blue-200' },
  { id: 'MUDANCA_ENDERECO', label: 'Mudança de Endereço', color: 'bg-purple-500', border: 'border-purple-200' },
  { id: 'SERVICOS_DIVERSOS', label: 'Serviços Diversos', color: 'bg-emerald-500', border: 'border-emerald-200' },
  { id: 'DEFEITO', label: 'Defeito', color: 'bg-orange-500', border: 'border-orange-200' },
  { id: 'DEFEITO_NAO_CONCLUIDO', label: 'Defeito Não Concluído', color: 'bg-red-500', border: 'border-red-200' },
];

export const APP_NAME = 'TechProd';
