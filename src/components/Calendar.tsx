import React from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, addMonths, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../utils';

interface CalendarProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  productionDays?: string[]; // ISO strings of days with production
}

export default function Calendar({ selectedDate, onDateSelect, productionDays = [] }: CalendarProps) {
  const [currentMonth, setCurrentMonth] = React.useState(startOfMonth(selectedDate));

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  return (
    <div className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden">
      <div className="p-4 border-bottom border-gray-100 flex items-center justify-between bg-gray-50/50">
        <div className="flex items-center gap-2">
          <CalendarIcon size={16} className="text-gray-400" />
          <h3 className="text-sm font-semibold text-gray-900 capitalize">
            {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
          </h3>
        </div>
        <div className="flex gap-1">
          <button onClick={prevMonth} className="p-1.5 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-gray-200">
            <ChevronLeft size={16} />
          </button>
          <button onClick={nextMonth} className="p-1.5 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-gray-200">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-7 gap-1 mb-2">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, index) => (
            <div key={`${day}-${index}`} className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-tighter">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {/* Padding for start of month */}
          {Array.from({ length: startOfMonth(currentMonth).getDay() }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          
          {days.map((day) => {
            const isSelected = isSameDay(day, selectedDate);
            const hasProduction = productionDays.some(pDay => isSameDay(new Date(pDay), day));
            
            return (
              <motion.button
                key={day.toString()}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onDateSelect(day)}
                className={cn(
                  "aspect-square flex flex-col items-center justify-center rounded-lg text-xs transition-all relative",
                  isSelected ? "bg-brand-blue text-white shadow-md" : "hover:bg-gray-100 text-gray-600",
                  isToday(day) && !isSelected && "border border-brand-blue/20 text-brand-blue font-bold"
                )}
              >
                {format(day, 'd')}
                {hasProduction && !isSelected && (
                  <div className="absolute bottom-1 w-1 h-1 bg-brand-blue rounded-full" />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
      
      <div className="p-3 bg-gray-50 border-t border-gray-100">
        <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase tracking-wider font-bold">
          <span>Ciclo {format(selectedDate, 'd') <= '10' ? '1' : format(selectedDate, 'd') <= '20' ? '2' : '3'}</span>
          <span>{format(selectedDate, 'dd/MM/yyyy')}</span>
        </div>
      </div>
    </div>
  );
}
