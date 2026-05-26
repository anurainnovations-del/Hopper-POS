import type { NavigatorScreenParams } from "@react-navigation/native";

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<MainStackParamList>;
};

export type AuthStackParamList = {
  Onboarding: undefined;
  Login: undefined;
  Register: undefined;
};

export type DeliveryAddressDraft = {
  id: string;
  latitude: number;
  longitude: number;
  placeAddress: string;
  streetHouseNumber: string;
  floorUnitRoom: string;
  deliveryInstructions: string;
  createdAt: string;
};

export type MainStackParamList = {
  WebLanding: undefined;
  Login: undefined;
  HomeTabs: undefined;
  StoreDetail: { storeId: string; storeName: string };
  Cart: undefined;
  Checkout: { storeId: string; storeName?: string };
  OrderDetail: { orderId: string };
  ProductDetail: { productId: string | number; storeId: string };
  OrderTracking: { orderId: string };
  DeliveryAddresses:
    | {
        upsertAddress?: DeliveryAddressDraft;
        saveMode?: "create" | "edit";
      }
    | undefined;
  LocationPicker:
    | {
        mode: "create";
      }
    | {
        mode: "edit";
        editingAddress: DeliveryAddressDraft;
      }
    | undefined;
  PaymentMethods: undefined;
  Settings: undefined;
  HelpSupport: undefined;
};

export type HomeTabParamList = {
  Home: { storeId?: string } | undefined;
  Stores: undefined;
  Orders: undefined;
  Account: undefined;
};
