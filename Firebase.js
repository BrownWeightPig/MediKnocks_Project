import firebase from '@react-native-firebase/app';
import auth from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import appleAuth from '@invertase/react-native-apple-authentication';

// Firebase 설정 정보
const firebaseConfig = {
  apiKey: "AIzaSyB-3QdbBue-o9dJcGaLU66f1Yu-2aBgcaU",
  authDomain: "mediknocks-80fa0.firebaseapp.com",
  projectId: "mediknocks-80fa0",
  storageBucket: "mediknocks-80fa0.firebasestorage.app",
  messagingSenderId: "188232379712",
  appId: "1:188232379712:web:bc168fed707c5d10cedea5",
  measurementId: "G-75GKYHXYQY"
};

// Firebase 초기화
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Firebase auth 인스턴스 가져오기
const authInstance = auth();

// Google Sign-In 구성
GoogleSignin.configure({
  webClientId: '188232379712-6g8sqpmc74gaq447o0r3i8d8jd52bfv7.apps.googleusercontent.com', // 웹 클라이언트 ID 설정
});

// 현재 로그인된 사용자 정보 가져오기
export const getCurrentUser = () => {
  const user = authInstance.currentUser;
  if (user) {
    const { uid, displayName, email } = user;
    return { uid, name: displayName, email };
  }
  return undefined;
};

// 이메일과 비밀번호로 로그인
export const login = async ({ email, password }) => {
  const userCredential = await authInstance.signInWithEmailAndPassword(email, password);
  return userCredential.user;
};

// 로그아웃
export const logout = async () => {
  return await authInstance.signOut();
};

// 회원가입 (이름, 이메일, 비밀번호)
export const signup = async ({ name, email, password }) => {
  const userCredential = await authInstance.createUserWithEmailAndPassword(email, password);
  const user = userCredential.user;
  
  // 사용자 이름 업데이트
  await user.updateProfile({
    displayName: name,
  });

  return user;
};

// 이메일 인증 보내기
export const sendVerificationEmail = async () => {
  const user = authInstance.currentUser;
  if (user) {
    try {
      await user.sendEmailVerification();
      console.log('Verification email sent successfully');
    } catch (error) {
      console.error('Error sending verification email:', error);
      throw error;
    }
  } else {
    throw new Error('No user is currently signed in.');
  }
};

// 비밀번호 재설정 이메일 보내기
export const sendResetPasswordEmail = async (email) => {
  try {
    await authInstance.sendPasswordResetEmail(email);
    console.log('Password reset email sent successfully');
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw error;
  }
};

// Google로 로그인
export const googleSignIn = async () => {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const { idToken } = await GoogleSignin.signIn();
    const googleCredential = auth.GoogleAuthProvider.credential(idToken);
    const userCredential = await authInstance.signInWithCredential(googleCredential);
    return userCredential.user;
  } catch (error) {
    console.error('Google sign-in failed:', error);
    return null;
  }
};

// Apple로 로그인
export const appleSignIn = async () => {
  try {
    const appleAuthRequestResponse = await appleAuth.performRequest({
      requestedOperation: appleAuth.Operation.LOGIN,
      requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
    });

    const { identityToken, authorizationCode } = appleAuthRequestResponse;
    if (!identityToken || !authorizationCode) {
      throw new Error('Apple Sign-In failed - no identity token or authorization code returned');
    }

    const appleCredential = auth.AppleAuthProvider.credential(identityToken, authorizationCode);
    const userCredential = await authInstance.signInWithCredential(appleCredential);
    return userCredential.user;
  } catch (error) {
    console.error('Apple sign-in failed:', error);
    return null;
  }
};

export const signupAndSendVerification = async (email) => {
  try {
    const password = 'do1119826'; // 임의의 비밀번호 설정

    // 사용자 등록
    const userCredential = await authInstance.createUserWithEmailAndPassword(email, password);
    const user = userCredential.user;

    if (user) {
      // 이메일 인증 요청
      await user.sendEmailVerification();
      console.log('Verification email sent successfully');
    }
  } catch (error) {
    console.error('Error during signup and verification:', error);
    throw error; // 에러는 상위로 전달
  }
};


// 사용자 삭제
export const deleteUserAccount = async () => {
  try {
    const user = authInstance.currentUser;
    if (user) {
      await user.delete();
      console.log('User deleted successfully');
    }
  } catch (error) {
    if (error.code === 'auth/requires-recent-login') {
      console.log('Re-authenticating user');
      await reauthenticateUser();  // Re-authenticate the user
      await deleteUserAccount(); // Try deleting again after re-authentication
    } else {
      console.error('Error deleting user:', error);
      throw error;
    }
  }
};

// 재인증 함수
export const reauthenticateUser = async (currentPassword) => {
  const user = authInstance.currentUser;
  if (user && user.email) {
    const credential = auth.EmailAuthProvider.credential(
      user.email,
      currentPassword
    );
    await user.reauthenticateWithCredential(credential);
    console.log('User reauthenticated successfully');
  } else {
    throw new Error('No user is currently signed in or email is missing.');
  }
};

export const updateUserPassword = async (newPassword) => {
  if (!newPassword || newPassword.trim() === '') {
    throw new Error('Given String is empty or null');
  }

  const user = authInstance.currentUser;
  if (user) {
    try {
      await user.updatePassword(newPassword);
      console.log('Password updated successfully');
    } catch (error) {
      console.error('Error updating password:', error);
      throw error;
    }
  } else {
    throw new Error('No user is currently signed in.');
  }
};


// `authInstance`를 내보내기
export { authInstance };
