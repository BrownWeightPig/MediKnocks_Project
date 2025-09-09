import React, { createContext, useState, ReactNode } from 'react';

export interface ModalContextType {
  callInProgressModalVisible: boolean;
  setCallInProgressModalVisible: React.Dispatch<React.SetStateAction<boolean>>;
}

export const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const ModalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [callInProgressModalVisible, setCallInProgressModalVisible] = useState(false);

  return (
    <ModalContext.Provider value={{ callInProgressModalVisible, setCallInProgressModalVisible }}>
      {children}
    </ModalContext.Provider>
  );
};
