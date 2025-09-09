// Help screen with FAQ section and search functionality
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, PixelRatio, TextInput, Image } from 'react-native';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { BackHandler } from 'react-native';
import { useAppNavigation, Routes } from '../../../../libs/navigation';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const scale = SCREEN_WIDTH / 390;
const scaleHeight = SCREEN_HEIGHT / 844;

function normalize(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

function normalizeHeight(size: number) {
  return Math.round(PixelRatio.roundToNearestPixel(size * scaleHeight));
}

const HelpScreen: React.FC = () => {
  const { language } = useLanguage();
  const { navigation } = useAppNavigation();

  // Handle Android back button navigation
  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
        "hardwareBackPress",
        backAction
      );
  
      return () => backHandler.remove();
    }, [navigation]);

    const translations = {
      en: {
        searchPlaceholder: 'Tap to search',
        searchInstruction: 'Search for your answer here',
        items: [
          {
            title: 'Service Related',
            questions: [
              { question: 'What is this app used for?', answer: 'You can consult with a doctor using chat.' },
              { question: 'How can I consult with a doctor through the app?', answer: 'First, select the department you want to consult with. Then, make a payment to consult with a doctor. Once the payment is completed and you are matched with a doctor, a chat room for the consultation will open.' },
              { question: 'Can I get a prescription?', answer: 'Yes, if the doctor makes a diagnosis and determines that a prescription is necessary, you will be able to receive a prescription within the app.' },
              { question: 'How can I view my prescription and consultation records?', answer: 'You can view them in the "History" menu within the app.' },
              { question: 'What should I do if I encounter a technical issue?', answer: 'Please select the Help menu in the Profile section to contact us for assistance.' },
            ],
          },
          {
            title: 'Account Management',
            questions: [
              { question: 'How can I create an account?', answer: 'You can create an account by clicking the "Sign up" button when you first launch the app. You will need to provide personal information such as your email and password.' },
              { question: 'I forgot my password. How can I recover it?', answer: 'Click the "Forgot Password?" button on the login page to reset your password. You will need to provide the email you used when signing up.' },
              { question: 'I want to change my account information.', answer: 'You can check the relevant account information in the Profile menu.' },
              { question: 'I want to delete my account.', answer: 'In the Profile menu, you can find the option to delete your account under the Account section.' },
            ],
          },
          {
            title: 'Other',
            questions: [
              { question: 'Can I change the language settings?', answer: 'Yes, you can change the language using the language switch button at the top left of the main screen. Currently, English and Spanish are supported.' },
              { question: 'How can I contact customer support?', answer: 'In the Profile section, select Help and scroll to Customer Service to contact the support team.' },
              { question: 'I couldn\'t find the answer I was looking for in the FAQs.', answer: 'Please contact us through Customer Service in the Help section of the Profile menu, and we will provide further assistance.' },
            ],
          },
        ],
      },
      es: {
        searchPlaceholder: 'Toque para buscar',
        searchInstruction: 'Busque su respuesta aquí',
        items: [
          {
            title: 'Relacionado con el servicio',
            questions: [
              { question: '¿Para qué sirve esta aplicación?', answer: 'Puede consultar con un médico mediante chat.' },
              { question: '¿Cómo puedo consultar a un médico a través de la app?', answer: 'Primero, seleccione el departamento con el que desea consultar. Luego, haga un pago para consultar con un médico. Una vez completado el pago y asignado un médico, se abrirá una sala de chat para la consulta.' },
              { question: '¿Puedo obtener una receta?', answer: 'Sí, si el médico realiza un diagnóstico y determina que es necesario una receta, podrá recibir una receta dentro de la app.' },
              { question: '¿Cómo puedo ver mi receta y registros de consulta?', answer: 'Puede verlos en el menú "Historial" dentro de la app.' },
              { question: '¿Qué debo hacer si encuentro un problema técnico?', answer: 'Seleccione el menú de Ayuda en la sección de Perfil para contactarnos y recibir asistencia.' },
            ],
          },
          {
            title: 'Gestión de cuenta',
            questions: [
              { question: '¿Cómo puedo crear una cuenta?', answer: 'Puede crear una cuenta haciendo clic en el botón "Registrarse" cuando inicie la aplicación por primera vez. Deberá proporcionar información personal como su correo electrónico y contraseña.' },
              { question: 'Olvidé mi contraseña. ¿Cómo puedo recuperarla?', answer: 'Haga clic en el botón "¿Olvidó su contraseña?" en la página de inicio de sesión para restablecer su contraseña. Deberá proporcionar el correo electrónico que utilizó al registrarse.' },
              { question: 'Quiero cambiar la información de mi cuenta.', answer: 'Puede verificar la información de su cuenta en el menú Perfil.' },
              { question: 'Quiero eliminar mi cuenta.', answer: 'En el menú Perfil, puede encontrar la opción de eliminar su cuenta en la sección de Cuenta.' },
            ],
          },
          {
            title: 'Otro',
            questions: [
              { question: '¿Puedo cambiar la configuración del idioma?', answer: 'Sí, puede cambiar el idioma usando el botón de cambio de idioma en la parte superior izquierda de la pantalla principal. Actualmente se admiten inglés y español.' },
              { question: '¿Cómo puedo contactar con el servicio de atención al cliente?', answer: 'En la sección Perfil, seleccione Ayuda y desplácese hasta Atención al cliente para contactar con el equipo de soporte.' },
              { question: 'No encontré la respuesta que buscaba en las preguntas frecuentes.', answer: 'Por favor contáctenos a través del Servicio al Cliente en la sección de Ayuda del menú Perfil, y le brindaremos más asistencia.' },
            ],
          },
        ],
      },
      ko: {
        searchPlaceholder: '검색하려면 탭하세요',
        searchInstruction: '여기에서 답변을 검색하세요',
        items: [
          {
            title: '서비스 관련',
            questions: [
              { question: '이 앱은 무엇에 사용되나요?', answer: '의사와 채팅으로 상담할 수 있습니다.' },
              { question: '앱을 통해 어떻게 의사와 상담할 수 있나요?', answer: '먼저 상담할 진료과를 선택하세요. 그런 다음, 의사와 상담하기 위해 결제를 완료하세요. 결제가 완료되고 의사가 배정되면 상담을 위한 채팅방이 열립니다.' },
              { question: '처방전을 받을 수 있나요?', answer: '네, 의사가 진단 후 처방이 필요하다고 판단하면 앱 내에서 처방전을 받을 수 있습니다.' },
              { question: '처방전과 상담 기록은 어디서 볼 수 있나요?', answer: '앱 내 "기록" 메뉴에서 확인할 수 있습니다.' },
              { question: '기술적 문제가 발생했을 때 어떻게 해야 하나요?', answer: '프로필 섹션의 도움말 메뉴에서 문의하시면 지원을 받으실 수 있습니다.' },
            ],
          },
          {
            title: '계정 관리',
            questions: [
              { question: '계정을 어떻게 만들 수 있나요?', answer: '앱을 처음 실행할 때 "가입하기" 버튼을 클릭하여 계정을 생성할 수 있습니다. 이메일과 비밀번호 등의 개인 정보를 입력해야 합니다.' },
              { question: '비밀번호를 잊어버렸습니다. 어떻게 복구할 수 있나요?', answer: '로그인 페이지에서 "비밀번호를 잊으셨나요?" 버튼을 클릭하여 비밀번호를 재설정할 수 있습니다. 가입할 때 사용한 이메일을 입력해야 합니다.' },
              { question: '계정 정보를 변경하고 싶습니다.', answer: '프로필 메뉴에서 관련 계정 정보를 확인할 수 있습니다.' },
              { question: '계정을 삭제하고 싶습니다.', answer: '프로필 메뉴의 계정 섹션에서 계정 삭제 옵션을 찾을 수 있습니다.' },
            ],
          },
          {
            title: '기타',
            questions: [
              { question: '언어 설정을 변경할 수 있나요?', answer: '네, 메인 화면 왼쪽 상단의 언어 전환 버튼을 통해 언어를 변경할 수 있습니다. 현재 영어와 스페인어를 지원합니다.' },
              { question: '고객 지원에 어떻게 연락할 수 있나요?', answer: '프로필 섹션에서 도움말을 선택하고 고객 서비스로 이동하여 지원 팀에 연락할 수 있습니다.' },
              { question: 'FAQ에서 원하는 답변을 찾지 못했습니다.', answer: '프로필 메뉴의 도움말 섹션의 고객 서비스를 통해 문의해 주시면 추가 도움을 드리겠습니다.' },
            ],
          },
        ],
      },
      jp: {
        searchPlaceholder: '検索するにはタップしてください',
        searchInstruction: 'ここで回答を検索してください',
        items: [
          {
            title: 'サービス関連',
            questions: [
              { question: 'このアプリは何に使用されますか？', answer: 'チャットで医師と相談できます。' },
              { question: 'アプリを通じてどのように医師と相談できますか？', answer: 'まず、相談したい診療科を選択してください。次に、医師と相談するために支払いを完了してください。支払いが完了し、医師が割り当てられると、相談用のチャットルームが開きます。' },
              { question: '処方箋はもらえますか？', answer: 'はい、医師が診断後に処方箋が必要と判断した場合、アプリ内で処方箋を受け取ることができます。' },
              { question: '処方箋と相談記録はどこで見ることができますか？', answer: 'アプリ内の「履歴」メニューで確認できます。' },
              { question: '技術的な問題が発生した場合はどうすればよいですか？', answer: 'プロフィールセクションのヘルプメニューからお問い合わせいただければ、サポートを受けることができます。' },
            ],
          },
          {
            title: 'アカウント管理',
            questions: [
              { question: 'アカウントはどのように作成できますか？', answer: 'アプリを初めて起動したときに「サインアップ」ボタンをクリックしてアカウントを作成できます。メールアドレスとパスワードなどの個人情報を入力する必要があります。' },
              { question: 'パスワードを忘れました。どのように回復できますか？', answer: 'ログインページで「パスワードをお忘れですか？」ボタンをクリックしてパスワードをリセットできます。サインアップ時に使用したメールアドレスを入力する必要があります。' },
              { question: 'アカウント情報を変更したいです。', answer: 'プロフィールメニューで関連するアカウント情報を確認できます。' },
              { question: 'アカウントを削除したいです。', answer: 'プロフィールメニューのアカウントセクションでアカウント削除オプションを見つけることができます。' },
            ],
          },
          {
            title: 'その他',
            questions: [
              { question: '言語設定を変更できますか？', answer: 'はい、メイン画面の左上にある言語切り替えボタンで言語を変更できます。現在、英語とスペイン語がサポートされています。' },
              { question: 'カスタマーサポートにはどのように連絡できますか？', answer: 'プロフィールセクションでヘルプを選択し、カスタマーサービスまでスクロールしてサポートチームに連絡できます。' },
              { question: 'FAQで探していた答えが見つかりませんでした。', answer: 'プロフィールメニューのヘルプセクションのカスタマーサービスからお問い合わせください。さらにサポートいたします。' },
            ],
          },
        ],
      },
    };    

  const content = translations[language];

  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');

  // Toggle FAQ question expansion
  const handleItemPress = (question: string) => {
    setOpenQuestion((prevQuestion) => (prevQuestion === question ? null : question));
  };

  // Filter FAQ topics based on search input
  const filteredTopics = content.items.map((topic) => {
    const filteredItems = topic.questions.filter((item) =>
      item.question.toLowerCase().includes(searchText.toLowerCase())
    );
    return {
      ...topic,
      questions: filteredItems,
    };
  }).filter(topic => topic.questions.length > 0);

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={{ paddingBottom: normalizeHeight(40) }}
    >
      <Text style={styles.instructionText}>{content.searchInstruction}</Text>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder={content.searchPlaceholder}
          placeholderTextColor="#888"
          onChangeText={setSearchText}
          value={searchText}
          editable={true}
        />
        {searchText.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <Image source={require('../../../../assets/clear_icon.png')} style={styles.searchIcon} />
          </TouchableOpacity>
        ) : (
          <Image source={require('../../../../assets/searchimg.png')} style={styles.searchIcon} />
        )}
      </View>

      {filteredTopics.map((topic, index) => (
        <View key={index} style={styles.topicSection}>
          <View style={styles.titleArea}>
            <Text style={styles.topicTitle}>{topic.title}</Text>
          </View>
          <View style={styles.itemsArea}>
            {topic.questions.map((item, idx) => (
              <View key={idx}>
                <TouchableOpacity
                  style={styles.itemContainer}
                  onPress={() => handleItemPress(item.question)}
                >
                  <Text style={[
                    styles.itemText, 
                    openQuestion === item.question && styles.activeItemText
                  ]}>
                    {item.question}
                  </Text>
                  <Image
                    source={
                      openQuestion === item.question
                        ? require('../../../../assets/down_arrow.png')
                        : require('../../../../assets/Right_arrow.png')
                    }
                    style={styles.arrowIcon}
                  />
                </TouchableOpacity>

                {openQuestion === item.question && (
                  <View style={styles.answerContainer}>
                    <Text style={styles.answerText}>{item.answer}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F9FC',
    paddingHorizontal: normalize(20),
    paddingTop: normalizeHeight(30),
  },
  instructionText: {
    fontSize: normalize(15),
    lineHeight: normalize(17),
    color: '#2F3637',
    marginBottom: normalize(12),
    fontFamily: 'Figtree-Regular',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: normalize(20),
    backgroundColor: '#2E7C9A33',
    paddingHorizontal: normalize(15),
    marginBottom: normalizeHeight(25),
    borderColor: '#2E7C9A33',
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    height: normalizeHeight(45),
    color: 'black',
    fontSize: normalize(16),
    fontFamily: 'Figtree-Regular',
  },
  searchIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  topicSection: {
    marginBottom: normalizeHeight(20),
    backgroundColor: '#FFFFFF',
    borderRadius: normalize(12),
    overflow: 'hidden',
  },
  titleArea: {
    padding: normalize(15),
    backgroundColor: '#FFFFFF',
    shadowColor: '#2E7C9A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
    zIndex: 1,
  },
  topicTitle: {
    fontSize: normalize(18),
    lineHeight: normalize(22),
    fontFamily: 'Figtree-Bold',
    color: '#2F3637',
  },
  itemsArea: {
    padding: normalize(15),
    backgroundColor: '#FFFFFF',
    shadowColor: '#2E7C9A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  itemContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: normalizeHeight(12),
  },
  arrowIcon: {
    width: normalize(45),
    height: normalize(45),
  },
  itemText: {
    fontSize: normalize(16),
    lineHeight: normalize(19),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  activeItemText: {
    color: '#2E7C9A',
  },
  answerContainer: {
    padding: normalize(15),
    backgroundColor: '#E0F7FA',
    borderRadius: 10,
  },
  answerText: {
    fontSize: normalize(16),
    lineHeight: normalize(19),
    color: '#2F3637',
    fontFamily: 'Figtree-Regular',
  },
});

export default HelpScreen;
