import React, { createContext, useState, ReactNode, useContext } from 'react';

export interface UserInfo {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birth: string;
  gender: string;
  address: string; // Combined address field
  address2: string;
  city: string;
  state: string;
  zipCode: string;
  medication: string;
  adverseDrugEffect: string;
  etc: string;
  isSocialLogin: boolean;
  SelectMedicalDepName: string;
  writeSymptom: string;
  medicalHistory: string[];
  paymentIntentId?: string;
  phoneNumber: string;
}

export interface UserContextType {
  userInfo: UserInfo;
  setUserInfo: React.Dispatch<React.SetStateAction<UserInfo>>;
}

const initialUserInfo: UserInfo = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  birth: '',
  gender: '',
  address: '', // Initialize with an empty string
  address2: '',
  city: '',
  state: '',
  zipCode: '',
  medication: '',
  adverseDrugEffect: '',
  etc: '',
  isSocialLogin: false,
  SelectMedicalDepName: '',
  writeSymptom: '',
  medicalHistory: [],
  phoneNumber: '',
};

export const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [userInfo, setUserInfo] = useState<UserInfo>(initialUserInfo);

  return (
    <UserContext.Provider value={{ userInfo, setUserInfo }}>
      {children}
    </UserContext.Provider>
  );
};

// Custom hook to use the UserContext
export const useUserContext = (): UserContextType => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUserContext must be used within a UserProvider');
  }
  return context;
};
