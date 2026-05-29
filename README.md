# Pedro's Roving Market
Pedro's Roving Market - Multi-platform Delivery Application.

## Overview
A comprehensive delivery platform consisting of three applications:
- **Customer App** - Mobile app for customers to place orders
- **Rider App** - Mobile app for delivery riders
- **Store POS** - Web-based point of sale system

## Prerequisites

Before you begin, ensure you have the following installed.:
- **Node.js** (v18 or higher)
- **npm** or **yarn**
- **Git**
- **Expo CLI**: `npm install -g expo-cli`
- **EAS CLI**: `npm install -g eas-cli`
- **Expo Account**: Sign up at [expo.dev](https://expo.dev)

### For Mobile Development
- **iOS Development**: macOS with Xcode installed
- **Android Development**: Android Studio with SDK installed
- **Physical Device** or **Emulator/Simulator**

## Installation

### 1. Clone the Repository
```bash
git clone https://github.com/AnuraInnovations/Pedros-Roving-Market.git
cd Pedros-Roving-Market
```

### 2. Install Dependencies

#### Customer App
```bash
cd apps/customer-app
npm install
```

#### Rider App
```bash
cd apps/rider-app
npm install
```

#### Store POS (Web)
```bash
cd apps/store-pos
npm install
```

### 3. Configure Environment Variables
Copy the example environment file and configure your variables:
```bash
cp .env.example .env
```

Edit `.env` with your Supabase credentials and other configuration.

## Development Workflow

### Running Development Servers

#### Customer App (Mobile)
```bash
cd apps/customer-app
npm start
```
This starts the Expo development server. You can then:
- Press `i` for iOS simulator
- Press `a` for Android emulator
- Scan QR code with Expo Go app on physical device

#### Rider App (Mobile)
```bash
cd apps/rider-app
npm start
```
Same options as Customer App.

#### Store POS (Web)
```bash
cd apps/store-pos
npm run dev
```
Opens web app at `http://localhost:5173` (or configured port)

### Development Client (Recommended for Native Features)

For testing native features and modules, use the development client:

```bash
# Customer App
cd apps/customer-app
npx expo run:android  # or npx expo run:ios

# Rider App
cd apps/rider-app
npx expo run:android  # or npx expo run:ios
```

## EAS Build & Deployment

### Initial EAS Setup

1. **Login to EAS**
```bash
eas login
```

2. **Configure Project**
```bash
cd apps/customer-app  # or apps/rider-app
eas build:configure
```

### Build Profiles

We have four build profiles configured in `eas.json`:

#### 1. **Development** - For internal testing
- Development client enabled
- Simulator/emulator builds
- APK format for Android
- Environment: `development`

```bash
# Build for Android
eas build --profile development --platform android

# Build for iOS (simulator)
eas build --profile development --platform ios

# Build for both platforms
eas build --profile development --platform all
```

#### 2. **Staging** - For pre-production testing
- Internal distribution
- Release configuration
- APK format for Android
- Environment: `staging`

```bash
eas build --profile staging --platform android
eas build --profile staging --platform ios
```

#### 3. **Preview** - For preview/demo builds
- Internal distribution
- APK format for Android
- Environment: `preview`

```bash
eas build --profile preview --platform all
```

#### 4. **Production** - For store deployment
- Auto-increment version numbers
- AAB format for Android (Google Play)
- Release configuration
- Environment: `production`

```bash
eas build --profile production --platform all
```

### Local Builds (macOS/Linux only)

For faster iteration during development:
```bash
eas build --profile development --platform android --local
```

**Note**: Local builds are not supported on Windows.

### Installing Development Builds

After a development build completes:

1. Download the build from the EAS dashboard or use the provided URL
2. **Android**: Install the APK on your device
3. **iOS**: Install via TestFlight or direct installation on simulator

Then run:
```bash
cd apps/customer-app  # or apps/rider-app
npm start
```

Scan the QR code from your development build app.

## Build Configuration

### Environment Variables per Profile

Each build profile sets the `APP_ENV` environment variable:
- `development`: `APP_ENV=development`
- `staging`: `APP_ENV=staging`
- `preview`: `APP_ENV=preview`
- `production`: `APP_ENV=production`

Use this in your code to configure API endpoints and feature flags:
```javascript
const API_URL = process.env.APP_ENV === 'production' 
  ? 'https://api.production.com'
  : 'https://api.staging.com';
```

### Bundle Identifiers / Package Names

- **Customer App**: 
  - iOS: `com.pedrosrovingmarket.customer`
  - Android: `com.pedrosrovingmarket.customer`
- **Rider App**:
  - iOS: `com.pedrosrovingmarket.rider`
  - Android: `com.pedrosrovingmarket.rider`

## CI/CD Pipeline

GitHub Actions workflows are configured for automated builds and deployments:

- **Customer App**: `.github/workflows/customer-app-build.yml`
- **Rider App**: `.github/workflows/rider-app-build.yml`
- **Store POS**: Deployed via Vercel

Builds trigger automatically on push to `main` or pull requests.

## Troubleshooting

### Common Issues

**"expo-dev-client not installed"**
```bash
npm install expo-dev-client
```

**"eas-cli not found"**
```bash
npm install -g eas-cli
```

**Build fails with credential errors**
```bash
eas credentials
```

**Metro bundler cache issues**
```bash
npx expo start -c
```

## Project Structure

```
Pedros-Roving-Market/
├── apps/
│   ├── customer-app/        # Customer mobile app (Expo)
│   │   ├── app.json
│   │   ├── eas.json
│   │   └── package.json
│   ├── rider-app/           # Rider mobile app (Expo)
│   │   ├── app.json
│   │   ├── eas.json
│   │   └── package.json
│   └── store-pos/           # POS web app (Vite + React)
│       └── package.json
├── supabase/                # Supabase configuration
└── .github/workflows/       # CI/CD workflows
```

## Tech Stack

- **Mobile Apps**: React Native, Expo
- **Web App**: React, Vite, TypeScript
- **Backend**: Supabase
- **Build & Deploy**: EAS Build, Vercel
- **CI/CD**: GitHub Actions

## Contributing

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Make your changes
3. Commit: `git commit -m "feat: your feature"`
4. Push: `git push origin feature/your-feature`
5. Create a Pull Request

## License

[Add your license here]
sheesha
