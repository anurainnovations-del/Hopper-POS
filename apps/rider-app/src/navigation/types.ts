import type { NavigatorScreenParams } from '@react-navigation/native';

export type HomeTabParamList = {
    Home: undefined;
    Map: undefined;
    Earnings: undefined;
    Profile: undefined;
};

export type MainStackParamList = {
    HomeTabs: NavigatorScreenParams<HomeTabParamList>;
    OrderDetail: { orderId: string };
};

export type AuthStackParamList = {
    Onboarding: undefined;
    Login: undefined;
    Register: undefined;
};

export type RootStackParamList = {
    Auth: NavigatorScreenParams<AuthStackParamList>;
    Main: NavigatorScreenParams<MainStackParamList>;
};

declare global {
    namespace ReactNavigation {
        interface RootParamList extends RootStackParamList { }
    }
}
