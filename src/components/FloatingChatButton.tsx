import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Platform, Image } from 'react-native';
import { Shadow } from 'react-native-shadow-2';
import { useLanguage } from '../contexts/LanguageContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const normalize = (size: number): number => {
  const scale = SCREEN_WIDTH / 390;
  return Math.round(size * scale);
};

interface FloatingChatButtonProps {
  onPress: () => void;
  visible: boolean;
  status?: string;
  medicalDepartment?: string;
}

const FloatingChatButton: React.FC<FloatingChatButtonProps> = ({ onPress, visible, status, medicalDepartment }) => {
  const { language } = useLanguage();

  if (!visible) return null;

  // Department name translations
  const departmentTranslations: Record<string, Record<string, string>> = {
    "Allergy and Immunology": {
      ko: "알레르기 및 면역학",
      es: "Alergia e Inmunología",
      jp: "アレルギー・免疫科"
    },
    "Cardiology": {
      ko: "심장내과",
      es: "Cardiología",
      jp: "循環器内科"
    },
    "Cardiothoracic Surgery": {
      ko: "흉부외과",
      es: "Cirugía Cardiotorácica",
      jp: "心臓血管外科"
    },
    "Dermatology": {
      ko: "피부과",
      es: "Dermatología",
      jp: "皮膚科"
    },
    "Emergency Medicine": {
      ko: "응급의학과",
      es: "Medicina de Emergencia",
      jp: "救急医学科"
    },
    "Endocrinology": {
      ko: "내분비내과",
      es: "Endocrinología",
      jp: "内分泌科"
    },
    "Family Medicine": {
      ko: "가정의학과",
      es: "Medicina Familiar",
      jp: "家庭医学科"
    },
    "Gastroenterology": {
      ko: "소화기내과",
      es: "Gastroenterología",
      jp: "消化器内科"
    },
    "General Surgery": {
      ko: "일반외과",
      es: "Cirugía General",
      jp: "一般外科"
    },
    "Hematology": {
      ko: "혈액내과",
      es: "Hematología",
      jp: "血液内科"
    },
    "Infectious Disease": {
      ko: "감염내과",
      es: "Enfermedades Infecciosas",
      jp: "感染症科"
    },
    "Internal Medicine": {
      ko: "내과",
      es: "Medicina Interna",
      jp: "内科"
    },
    "Nephrology": {
      ko: "신장내과",
      es: "Nefrología",
      jp: "腎臓内科"
    },
    "Neurology": {
      ko: "신경과",
      es: "Neurología",
      jp: "神経内科"
    },
    "Neurosurgery": {
      ko: "신경외과",
      es: "Neurocirugía",
      jp: "脳神経外科"
    },
    "Obstetrics and Gynecology": {
      ko: "산부인과",
      es: "Obstetricia y Ginecología",
      jp: "産婦人科"
    },
    "Oncology": {
      ko: "종양내과",
      es: "Oncología",
      jp: "腫瘍内科"
    },
    "Ophthalmology": {
      ko: "안과",
      es: "Oftalmología",
      jp: "眼科"
    },
    "Orthopedic Surgery": {
      ko: "정형외과",
      es: "Cirugía Ortopédica",
      jp: "整形外科"
    },
    "Otolaryngology / ENT": {
      ko: "이비인후과",
      es: "Otorrinolaringología",
      jp: "耳鼻咽喉科"
    },
    "Pediatrics": {
      ko: "소아청소년과",
      es: "Pediatría",
      jp: "小児科"
    },
    "Physical Medicine and Rehabilitation": {
      ko: "재활의학과",
      es: "Medicina Física y Rehabilitación",
      jp: "リハビリテーション科"
    },
    "Plastic Surgery": {
      ko: "성형외과",
      es: "Cirugía Plástica",
      jp: "形成外科"
    },
    "Psychiatry": {
      ko: "정신건강의학과",
      es: "Psiquiatría",
      jp: "精神科"
    },
    "Pulmonary Medicine": {
      ko: "호흡기내과",
      es: "Medicina Pulmonar",
      jp: "呼吸器内科"
    },
    "Rheumatology": {
      ko: "류마티스내과",
      es: "Reumatología",
      jp: "リウマチ科"
    },
    "Urology": {
      ko: "비뇨의학과",
      es: "Urología",
      jp: "泌尿器科"
    },
    "General": {
      ko: "일반",
      es: "General",
      jp: "一般"
    }
  };

  // Get translated department name
  const getTranslatedDepartment = (dept: string | undefined) => {
    if (!dept) return '';
    if (language === 'en') return dept;
    return departmentTranslations[dept]?.[language] || dept;
  };

  // Determine title based on status
  const getTitleText = () => {
    const translatedDept = getTranslatedDepartment(medicalDepartment);

    if (status === 'PRE_EXAMINATION_WAIT' && medicalDepartment) {
      // When waiting, show department
      const deptTexts = {
        en: `Matching ${medicalDepartment} doctor`,
        es: `Emparejando médico de ${translatedDept}`,
        ko: `${translatedDept} 의사 매칭 중`,
        jp: `${translatedDept}医師のマッチング中`
      };
      return deptTexts[language] || deptTexts.en;
    } else if (status === 'PRE_EXAMINATION_IN_PROGRESS') {
      const texts = {
        en: 'Pre-examination in progress',
        es: 'Pre-examen en progreso',
        ko: '사전 진료 진행 중',
        jp: '事前診察進行中'
      };
      return texts[language] || texts.en;
    } else if (status === 'MAIN_CONSULTATION_WAIT' && medicalDepartment) {
      const deptTexts = {
        en: `Matching ${medicalDepartment} doctor`,
        es: `Emparejando médico de ${translatedDept}`,
        ko: `${translatedDept} 의사 매칭 중`,
        jp: `${translatedDept}医師のマッチング中`
      };
      return deptTexts[language] || deptTexts.en;
    } else if (status === 'MAIN_CONSULTATION_IN_PROGRESS') {
      const texts = {
        en: 'Main consultation in progress',
        es: 'Consulta principal en progreso',
        ko: '진료 진행 중',
        jp: '診察進行中'
      };
      return texts[language] || texts.en;
    }
    // Default
    return language === 'ko' ? '진료 진행 중' :
           language === 'es' ? 'Consulta en progreso' :
           language === 'jp' ? '診察進行中' :
           'Consultation in progress';
  };

  const subtitleTexts = {
    en: 'Click the button to return to the chat room',
    es: 'Haz clic para volver a la sala de chat',
    ko: '버튼을 눌러 채팅방으로 돌아가세요',
    jp: 'ボタンを押してチャットルームに戻る'
  };

  return (
    <View style={styles.container}>
      <Shadow
        distance={10}
        offset={[0, 4]}
        startColor={'#0000001A'}
        containerStyle={{ borderRadius: normalize(35) }}
      >
        <TouchableOpacity style={styles.button} onPress={onPress} activeOpacity={0.8}>
          <View style={styles.iconContainer}>
            <Image
              source={require('../../src/assets/Stethoscope.png')}
              style={styles.iconImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.textContainer}>
            <Text style={styles.title}>{getTitleText()}</Text>
            <Text style={styles.subtitle}>{subtitleTexts[language] || subtitleTexts.en}</Text>
          </View>
          <Image
            source={require('../../src/assets/iconBack.png')}
            style={[styles.arrowIcon, { tintColor: '#FFFFFF', transform: [{ rotate: '180deg' }] }]}
            resizeMode="contain"
          />
        </TouchableOpacity>
      </Shadow>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 105 : 103,
    width: '100%',
    alignItems: 'center',
    zIndex: 999,
    elevation: 999,
  },
  button: {
    width: SCREEN_WIDTH * 0.9,
    height: 80,
    borderRadius: normalize(40),
    backgroundColor: '#5E5E5E',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: normalize(15),
  },
  iconContainer: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(24),
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#01B6CD',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: normalize(12),
  },
  iconImage: {
    width: normalize(28),
    height: normalize(28),
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: normalize(16),
    fontFamily: 'Figtree-Bold',
    color: '#FFFFFF',
    marginBottom: normalize(2),
    textAlign: 'left',
    lineHeight: normalize(20),
  },
  subtitle: {
    fontSize: normalize(11),
    fontFamily: 'Figtree-Regular',
    color: '#9CABAD',
    textAlign: 'left',
    lineHeight: normalize(14),
  },
  arrowIcon: {
    width: normalize(18),
    height: normalize(18),
    marginLeft: normalize(8),
  },
});

export default FloatingChatButton;