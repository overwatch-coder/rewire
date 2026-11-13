import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * expoGoConfig can be non-null in standalone apps because expo-constants also
 * exposes the embedded app manifest through that legacy getter. Use Expo Go's
 * runtime version together with the store-client environment to avoid treating
 * installed builds as Expo Go.
 */
export function isRunningInExpoGo() {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient &&
    Constants.expoVersion != null
  );
}
