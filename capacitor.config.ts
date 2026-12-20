export interface CapacitorConfigSpec {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    androidScheme: 'https' | 'http';
    cleartext: boolean;
  };
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
    initialFocus: boolean;
  };
}

const config: CapacitorConfigSpec = {
  appId: 'com.cartoonfootball.propitch',
  appName: 'Cartoon Football',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#030820',
    initialFocus: true,
  },
};

export default config;
