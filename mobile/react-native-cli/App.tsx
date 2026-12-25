import { StatusBar } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Shop } from "./src/Shop";

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F6F7F9" }}>
        <Shop />
      </SafeAreaView>
      <StatusBar barStyle="dark-content" />
    </SafeAreaProvider>
  );
}
