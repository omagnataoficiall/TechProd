import React from 'react';
import { motion } from 'motion/react';
import { Plus, Minus, Info } from 'lucide-react';
import { cn } from '../utils';

interface ProductionColumnProps {
  title: string;
  count: number;
  onIncrement: () => void;
  onDecrement: () => void;
  colorClass: string;
  icon?: React.ReactNode;
}

export default function ProductionColumn({ 
  title, 
  count, 
  onIncrement, 
  onDecrement, 
  colorClass,
  icon 
}: ProductionColumnProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col h-full bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden group"
    >
      <div className={cn("p-4 flex items-center justify-between border-b border-gray-100", colorClass.replace('bg-', 'text-'))}>
        <div className="flex items-center gap-2">
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", colorClass, "bg-opacity-10")}>
            {icon}
          </div>
          <h3 className="text-xs font-bold uppercase tracking-wider">{title}</h3>
        </div>
        <Info size={14} className="text-gray-300 group-hover:text-brand-blue transition-colors cursor-help" />
      </div>
      
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div className="relative">
          <motion.span 
            key={count}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-6xl font-black tracking-tighter text-gray-900"
          >
            {count}
          </motion.span>
          <div className="absolute -top-2 -right-4 text-[10px] font-bold text-gray-400 uppercase">Unid</div>
        </div>

        <div className="flex gap-3 w-full">
          <button 
            onClick={onDecrement}
            disabled={count <= 0}
            className="flex-1 py-3 rounded-xl border border-gray-200 flex items-center justify-center hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Minus size={20} />
          </button>
          <button 
            onClick={onIncrement}
            className={cn(
              "flex-[2] py-3 rounded-xl text-white flex items-center justify-center shadow-lg active:scale-95 transition-all",
              colorClass
            )}
          >
            <Plus size={20} />
          </button>
        </div>
      </div>
      
      <div className="p-3 bg-gray-50/50 border-t border-gray-100 flex justify-center">
        <span className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">Produção Diária</span>
      </div>
    </motion.div>
  );
}
