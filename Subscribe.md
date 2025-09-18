# 프로젝트 인수인계 문서 (Project Handover Documentation)

## 📱 프로젝트 개요
MediKnocks - 의료 상담 모바일 애플리케이션 (React Native)

---

## 📁 폴더 구조 및 용도

### 🔧 루트 디렉토리
- **android/** - Android 플랫폼 관련 설정 및 네이티브 코드
- **ios/** - iOS 플랫폼 관련 설정 및 네이티브 코드
- **src/** - 메인 소스 코드 디렉토리
- **public/** - 정적 파일 (Firebase 호스팅용)
- **.firebase/** - Firebase 설정 파일
- **node_modules/** - 프로젝트 의존성 패키지

### 📂 src/ 디렉토리 구조

#### /src/screens/
애플리케이션의 모든 화면 컴포넌트
- **Login/** - 로그인 관련 화면
  - `LoginDetailScreen.tsx` - 메인 로그인 화면
  - `ConnectScreen.tsx` - 연결 화면
  - `ForgotPasswordScreen.tsx` - 비밀번호 찾기
  - `PasswordSetScreen.tsx` - 비밀번호 설정

- **Signup/** - 회원가입 관련 화면
  - `CreateAccountScreen.tsx` - 계정 생성
  - `SetProfileScreen.tsx` - 프로필 설정
  - `MaleMedicalHistoryScreen.tsx` - 의료 기록
  - `CompleteSignup.tsx` - 가입 완료

- **Main/** - 메인 기능 화면
  - **Chat/** - 채팅 및 영상통화
    - `GroupChannelScreen.tsx` - 1:1 채팅 화면
    - `GroupChannelListScreen.tsx` - 채팅 목록
    - `VideoCall/` - 영상통화 관련 컴포넌트
  - **Clinic/** - 클리닉 선택 및 결제
    - `ChooseClinicScreen.tsx` - 클리닉 선택
    - `BeforePayment.tsx` - 결제 전 화면
    - `CompletePayment.tsx` - 결제 완료
  - **Profile/** - 사용자 프로필
    - `ProfileScreen.tsx` - 프로필 메인
    - `EditProfileScreen.tsx` - 프로필 편집
    - `AccountScreen.tsx` - 계정 설정
    - `StripePaymentScreen.tsx` - 결제 방법 관리

#### /src/contexts/
전역 상태 관리 (Context API)

**1. `RootContext.tsx` - SendBird SDK 초기화 및 관리**
   - SendBird Chat SDK 초기화 및 연결 관리
   - 현재 사용자 정보 저장 및 업데이트
   - SDK 인스턴스 전역 제공
   - 주요 기능:
     - `sdk`: SendBird SDK 인스턴스
     - `user`: 현재 접속한 사용자 정보
     - `setUser`: 사용자 정보 업데이트
   - RootProvider로 앱 전체를 감싸서 SDK 접근 가능

**2. `UserContext.tsx` - 사용자 정보 관리**
   - 사용자 프로필 정보 전역 상태 관리
   - UserInfo 인터페이스:
     - `email`: 사용자 이메일
     - `firstName`, `lastName`: 이름
     - `birth`, `gender`: 생년월일, 성별
     - `address`, `city`, `state`, `zipCode`: 주소 정보
     - `phoneNumber`: 전화번호
     - `medication`, `adverseDrugEffect`: 약물 정보
     - `isSocialLogin`: 소셜 로그인 여부
     - `SelectMedicalDepName`: 선택한 진료과
     - `medicalHistory`: 의료 기록
   - UserProvider로 사용자 정보 전역 접근 가능

**3. `LanguageContext.tsx` - 다국어 설정**
   - 4개 언어 지원: 영어(en), 스페인어(es), 한국어(ko), 일본어(jp)
   - AsyncStorage에 언어 설정 저장
   - 주요 기능:
     - `language`: 현재 선택된 언어
     - `setLanguage`: 언어 변경 함수
   - 앱 시작 시 저장된 언어 설정 자동 로드
   - 언어 변경 시 AsyncStorage에 자동 저장

**4. `ModalContext.tsx` - 모달 상태 관리**
   - 전역 모달 표시 상태 제어
   - 주요 기능:
     - `modalVisible`: 모달 표시 여부
     - `setModalVisible`: 모달 상태 변경
   - GlobalModal 컴포넌트와 연동
   - 여러 화면에서 공통 모달 사용 가능

#### /src/components/
재사용 가능한 컴포넌트
- `UserMessageView.tsx` - 사용자 메시지 UI
- `AdminMessageView.tsx` - 관리자 메시지 UI
- `FileMessageView.tsx` - 파일 메시지 UI
- `SendInput.tsx` - 메시지 입력 컴포넌트
- `Loading.tsx` - 로딩 인디케이터
- `SBButton.tsx`, `SBText.tsx`, `SBTextInput.tsx` - 커스텀 UI 컴포넌트

#### /src/libs/
유틸리티 및 헬퍼 함수
- `navigation.ts` - 네비게이션 타입 및 라우팅 정의
- `auth.ts` - 인증 관련 유틸리티
- `TokenManager.ts` - 토큰 관리
- `notifications.ts` - 푸시 알림 처리
- `permissions.ts` - 권한 관리
- `utils.ts` - 공통 유틸리티 함수

#### /src/assets/
이미지, 아이콘, 사운드 파일
- 이미지 리소스 (PNG 파일)
- 사운드 파일 (MP3)
- 폰트 파일 (fonts/)

#### /src/hooks/
커스텀 React Hooks
- 다양한 SendBird 관련 훅
- 채팅 및 통화 기능 훅

---

## 💻 코드 문법 및 컨벤션

### TypeScript 사용
```typescript
// 타입 정의 예시
export type Language = 'en' | 'es' | 'ko' | 'jp';

interface UserInfo {
  email: string;
  firstName?: string;
  lastName?: string;
  // ...
}

// 컴포넌트 정의
const ComponentName: React.FC<Props> = ({ prop1, prop2 }) => {
  // ...
};
```

### 스타일링
- `StyleSheet.create()` 사용
- 컴포넌트 하단에 스타일 정의
```typescript
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
});
```

### 다국어 지원 패턴
```typescript
const texts = {
  en: { title: 'Title' },
  es: { title: 'Título' },
  ko: { title: '제목' },
  jp: { title: 'タイトル' },
};
const currentTexts = texts[language] || texts.en;
```

---

## 🔌 주요 서비스 통합

### 💬 채팅 및 영상통화 - SendBird
- **SDK**: `@sendbird/chat`, `@sendbird/calls-react-native`
- **APP_ID**: `D3977B5D-9B96-4530-A606-88DA7E02906A`
- **API_TOKEN**: `28cafac2785edc8317e1ff13fc1090d6c7732c50`
- **주요 기능**:
  - 1:1 채팅 (GroupChannel)
  - 파일 전송
  - 실시간 메시지
  - 음성/영상 통화

### 🔐 로그인 - Firebase
- **인증 방법**:
  - 이메일/비밀번호 로그인
  - 소셜 로그인 (Google, Apple)
- **Firebase Auth** 사용
- **설정 파일**:
  - Android: `google-services.json`
  - iOS: `GoogleService-Info.plist`

### 💳 결제 - Stripe
- **현재**: Stripe 결제 시스템 구현
- **향후 계획**: PNC Bank로 변경 가능 (미정)
- **주요 기능**:
  - 결제 방법 저장/관리
  - 구독 결제
  - 결제 이력 관리
- **관련 화면**: `StripePaymentScreen.tsx`

---

## 🔔 알림 시스템

### 푸시 알림
- **라이브러리**: `react-native-push-notification`
- **채널 ID**: `sound-channel`
- **사운드 파일**: `complete_payment.mp3`

### ⚠️ 영상통화 참여 알림 (점검 필요)
- **현재 상태**: 구현되어 있으나 점검 필요
- **위치**: `/src/screens/Main/Chat/VideoCall/`
- **요구사항**: 
  - 상대방이 영상통화 참여 시 알림 표시
  - SendBird Calls SDK의 이벤트 리스너 활용
  - 백그라운드 상태에서도 알림 수신 필요

**점검 사항**:
1. 영상통화 이벤트 리스너 정상 작동 확인
2. 백그라운드 알림 처리 로직 검증
3. iOS/Android 플랫폼별 알림 권한 설정
4. CallKit (iOS) / ConnectionService (Android) 통합 상태

---

## 🚀 개발 환경 설정

### 필수 설치 항목
```bash
# Node.js (v14 이상)
# React Native CLI
npm install -g react-native-cli

# iOS 개발 (Mac only)
# Xcode 설치
# CocoaPods 설치
sudo gem install cocoapods

# 프로젝트 의존성 설치
npm install
cd ios && pod install
```

### 실행 명령어
```bash
# Metro 번들러 시작
npm start

# iOS 실행
npm run ios

# Android 실행
npm run android

# 빌드 (Android)
cd android && ./gradlew assembleRelease
```

---

## 📝 추가 참고사항

### 서버 정보
- **AWS API 서버**: `3.133.37.25`
- **API 서버**: `203.241.247.55`
- **인증 포트**: `3500`

### 환경 변수
- API 키 및 토큰 보안 관리 필수

### 테스트 계정
- 개발용 테스트 계정 정보는 별도 문서 참조

### 버전 관리
- 현재 버전: 1.0.1
- 버전 체크 API 구현됨 (강제 업데이트 지원)

---

## 📞 문의사항
추가 문의사항이 있으신 경우 이전 담당자에게 연락 부탁드립니다.
- 이름: 차 건민
- 전화번호: 010-8859-6076
- 이메일: keonmin6066@naver.com
---

*마지막 업데이트: 2025년 9월 8일*