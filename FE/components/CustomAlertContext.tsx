import React, { createContext, useContext } from 'react';
import CustomAlert from './CustomAlert';
import useCustomAlert from '@/hooks/useCustomAlert';

const CustomAlertContext = createContext<any>(null);

export function CustomAlertProvider({ children }: { children: React.ReactNode }) {
  const alert = useCustomAlert();

  return (
    <CustomAlertContext.Provider value={alert}>
      {children}
      
      <CustomAlert
        visible={alert.alertVisible}
        title={alert.alertTitle}
        message={alert.alertMessage}
        type={alert.alertType}
        buttons={alert.alertButtons}
        onRequestClose={alert.hideAlert}
      />
    </CustomAlertContext.Provider>
  );
}

export function useAlert() {
  return useContext(CustomAlertContext);
}