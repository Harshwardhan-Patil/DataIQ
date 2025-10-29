import React from 'react';
import { createPortal } from 'react-dom';
import ToastNotification, { type Toast } from './ToastNotification';
import { useToastStore } from '@/store/toastStore';

const ToastContainer: React.FC = () => {
  const toasts = useToastStore(state => state.toasts);
  const removeToast = useToastStore(state => state.removeToast);

  if (toasts.length === 0) return null;

  return createPortal(
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-sm w-full">
      {toasts.map((toast) => (
        <ToastNotification
          key={toast.id}
          toast={toast}
          onDismiss={removeToast}
        />
      ))}
    </div>,
    document.body
  );
};

export default ToastContainer;
