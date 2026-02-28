import React from 'react';
import { Outlet } from 'react-router-dom';
import { motion } from 'motion/react';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-secondary flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background Blobs */}
      <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[500px] bg-primary/10 rounded-full blur-[100px]" />
      <div className="absolute bottom-[-50px] right-[50px] w-[300px] h-[300px] bg-accent/10 rounded-full blur-[80px]" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-md relative z-10"
      >
        <div className="bg-white dark:bg-dark-surface rounded-[32px] p-10 shadow-2xl border border-white/10">
          <div className="flex items-center justify-center gap-3 mb-10">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-black text-2xl shadow-lg">
              A
            </div>
            <span className="font-display font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white">
              Audit<span className="text-primary">Pro</span><span className="text-accent">360</span>
            </span>
          </div>
          <Outlet />
        </div>
      </motion.div>
    </div>
  );
};
