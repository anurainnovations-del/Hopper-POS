import type { LinkingOptions } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import type { RootStackParamList } from './types';

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/'), 'pedros://', 'https://pedros.app'],
  config: {
    screens: {
      Auth: {
        screens: {
          Onboarding: 'onboarding',
          Login: 'login',
          Register: 'register',
        },
      },
      Main: {
        screens: {
          HomeTabs: {
            screens: {
              Home: 'home',
              Menu: 'menu',
              Orders: 'orders',
              Account: 'account',
            },
          },
          ProductDetail: 'product/:productId',
          Cart: 'cart',
          Checkout: 'checkout',
          OrderTracking: 'orders/:orderId/track',
        },
      },
    },
  },
};
