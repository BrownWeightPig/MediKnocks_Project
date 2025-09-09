import {createNavigationContainerRef, Route, StackActions, useNavigation, useRoute} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import { NativeModules } from 'react-native';

const { NavigationModule } = NativeModules;

export default {
  setCurrentChannelUrl: (channelUrl: string) => {
    NavigationModule.setCurrentChannelUrl(channelUrl);
  }
};

// Define EmrDataForNav here or import it if it's in a shared types file
// This should match the structure passed from ChooseClinicScreen
interface EmrDataForNav {
  user_weight?: string;
  user_height_feet?: string;
  user_height_inch?: string;
  user_bmi?: string;
  social_history_smoke?: string;
  social_history_alcohol?: string;
  pregnancy?: string; // Assuming string based on previous discussions for dropdown
  chief_complaints?: string;
  specific_cosc?: string;
  past_history?: string;
  family_history?: string;
  medication?: string;
  allergies?: string;
  reason_visit?: string;
  createdAt?: string;
  _id?: string;
}

type ExtractParams<R extends Routes, U extends RouteParamsUnion> = U extends {
  route: R;
  params: infer P;
}
  ? P
  : never;
type RouteParams<R extends Routes> = ExtractParams<R, RouteParamsUnion>;
type ParamListBase<T extends RouteParamsUnion = RouteParamsUnion> = {
  [k in T['route']]: T extends {route: k; params: infer P} ? P : never;
};

type RouteProps<T extends Routes, P extends Record<string, unknown> = Record<string, string>> = {
  navigation: NativeStackNavigationProp<ParamListBase, T>;
  route: Route<T, RouteParams<T>>;
} & P;

type ScreenPropsNavigation<T extends Routes> = RouteProps<T>['navigation'];
type ScreenPropsRoute<T extends Routes> = RouteProps<T>['route'];

type ChannelUrlParams = {
  channelUrl: string;
  callId?: string;
  paymentDueTime?: string | null;
  emrData?: EmrDataForNav | null; // <<< ADDED emrData HERE
};

export type RouteParamsUnion =
  | {
      route: Routes.Connect;
      params: undefined;
    }
  | {
      route: Routes.GroupChannelList;
      params: undefined;
    }
  | {
      route: Routes.GroupChannel;
      params: ChannelUrlParams; // This will now include emrData
    }
  | {
      route: Routes.LoginDetail;
      params: { from?: string };
    }
  | {
      route: Routes.Signup;
      params: undefined;
    }
  | {
      route: Routes.ForgotPassword;
      params: undefined;
    }
  | {
      route: Routes.CreateAccount;
      params: undefined;
    }
  | {
      route: Routes.VerificationAccount
      params: undefined;
    }
  | {
      route: Routes.PasswordSet
      params: undefined;
    }
  | {
      route: Routes.SetProfile
      params: { from?: string };
    }
  | {
      route: Routes.MaleMedicalHistory
      params: { isSocialLogin: boolean };
    }
  | {
      route: Routes.FemaleMedicalHistory
      params: undefined;
    }
  | {
      route: Routes.ChooseClinic
      params: undefined;
    }
  | {
      route: Routes.Profile
      params: undefined;
    }
  | {
      route: Routes.BottomTabNavigator;
      params: undefined;
    }
  | {
      route: Routes.EditProfile;
      params: undefined;
    }
  | {
      route: Routes.BeforePayment;
      params: undefined;
    }
  | {
      route: Routes.CompleteSignup;
      params: undefined;
    }
  | {
      route: Routes.CompletePayment;
      params: undefined;
    }
  | {
      route: Routes.AccountScreen;
      params: undefined;
    }
  | {
      route: Routes.CompleteAccount;
      params: undefined;
    }
  | {
      route: Routes.GlobalModal;
      params: undefined;
    }
  | {
      route: Routes.Help;
      params: undefined;
    }
  | {
      route: Routes.VoiceRecognition;
      params: undefined;
    }
  | {
      route: Routes.DevicePermissions;
      params: undefined;
    }
  | {
      route: Routes.GroupCallRoom;
      params: {
        roomId: string;
        isCreated?: boolean;
      };
    }
  | {
      route: Routes.StripePayment;
      params: undefined;
    };

export enum Routes {
  Connect = 'Connect',
  GroupChannelList = 'GroupChannelList',
  GroupChannel = 'GroupChannel',
  LoginDetail = 'LoginDetail',
  Signup = 'Signup',
  ForgotPassword = 'ForgotPassword',
  CreateAccount = 'CreateAccount',
  VerificationAccount = 'VerificationAccount',
  PasswordSet = 'PasswordSet',
  SetProfile = 'SetProfile',
  MaleMedicalHistory = 'MaleMedicalHistory',
  FemaleMedicalHistory = 'FemaleMedicalHistory',
  ChooseClinic = 'ChooseClinic',
  Profile = 'Profile',
  BottomTabNavigator = 'BottomTabNavigator',
  EditProfile = 'EditProfile',
  BeforePayment = 'BeforePayment',
  CompleteSignup = 'CompleteSignup',
  CompletePayment = 'CompletePayment',
  AccountScreen = 'AccountScreen',
  CompleteAccount = 'CompleteAccount',
  GlobalModal='GlobalModal',
  Help = 'Help',
  VoiceRecognition = 'VoiceRecognition',
  DevicePermissions = 'DevicePermissions',
  GroupCallRoom = 'GroupCallRoom',
  StripePayment = 'StripePayment'
}

export const useAppNavigation = <T extends Routes>() => {
  const navigation = useNavigation<ScreenPropsNavigation<T>>();
  const {params} = useRoute<ScreenPropsRoute<T>>();

  return {navigation, params: params as NonNullable<typeof params>};
};
export const navigationRef = createNavigationContainerRef<ParamListBase>();
export const navigationActions = {
  navigate<T extends Routes>(name: T, params: RouteParams<T>) {
    if (navigationRef.isReady()) {
      const currentRoute = navigationRef.getCurrentRoute();
      if (currentRoute?.name && currentRoute.name === name) {
        navigationRef.dispatch(StackActions.replace(name, params));
      } else {
        // @ts-ignore
        navigationRef.navigate<Routes>(name, params);
      }
    }
  },
  push<T extends Routes>(name: T, params: RouteParams<T>) {
    if (navigationRef.isReady()) {
      navigationRef.dispatch(StackActions.push(name, params));
    }
  },
  goBack() {
    if (navigationRef.isReady()) {
      navigationRef.goBack();
    }
  },
};