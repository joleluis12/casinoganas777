import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  BackHandler,
  Alert,
  Image,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const { width, height } = Dimensions.get("window");

const PARTICLE_COUNT = 35;

const CoinToss = ({}) => {
  const { user } = useAuth();

  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [side, setSide] = useState<"cara" | "cruz" | null>(null);
  const [choice, setChoice] = useState<"cara" | "cruz" | null>(null);

  const [bet, setBet] = useState(50);       // ⭐ APUESTA DINÁMICA
  const [lastPrize, setLastPrize] = useState(0);
  const [balance, setBalance] = useState(0);

  const flipAnim = useRef(new Animated.Value(0)).current;

  // Cargar saldo
  useEffect(() => {
    const load = async () => {
      if (user?.id) {
        const data = await getUserBalance(user.id);
        setBalance(Number(data.balance || 0));
      }
    };
    load();
  }, []);

  // partículas
  const particles = Array.from({ length: PARTICLE_COUNT }).map(
    () => new Animated.Value(Math.random() * height)
  );

  useEffect(() => {
    particles.forEach((p) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(p, {
            toValue: height,
            duration: 1200 + Math.random() * 500,
            useNativeDriver: true,
          }),
          Animated.timing(p, {
            toValue: -80,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      ).start();
    });
  }, []);

  // Bloqueo atrás
  useEffect(() => {
    const backAction = () => {
      if (flipping) {
        Alert.alert("⛔", "La moneda está girando.");
        return true;
      }
      return false;
    };
    const handler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => handler.remove();
  }, [flipping]);

  // rotación suave
  const rotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "900deg"],
  });

  const flipCoin = async () => {
    if (flipping || !user) return;
    if (!choice) {
      Alert.alert("Selecciona", "Elige cara o cruz antes de jugar.");
      return;
    }

    setFlipping(true);
    setResult(null);

    const balanceData = await getUserBalance(user.id);
    let currentBalance = Number(balanceData.balance || 0);
    setBalance(currentBalance);

    if (currentBalance < bet) {
      Alert.alert("Saldo insuficiente", "No tienes créditos.");
      setFlipping(false);
      return;
    }

    flipAnim.setValue(0);

    Animated.timing(flipAnim, {
      toValue: 1,
      duration: 1200,
      useNativeDriver: true,
    }).start(async () => {
      const outcome = Math.random() < 0.5 ? "cara" : "cruz";
      setSide(outcome);

      const win = outcome === choice;
      const reward = win ? bet * 2 : 0;     // ⭐ PAYOUT DINÁMICO

      const newBalance = currentBalance - bet + reward;
      await updateUserBalance(user.id, newBalance, bet, reward);

      setBalance(newBalance);
      setLastPrize(reward);

      setResult(
        win
          ? `🎉 ¡Acertaste y ganaste ${reward} créditos!`
          : "😢 No acertaste… Suerte la próxima."
      );

      setFlipping(false);
    });
  };

  return (
    <View style={styles.container}>
      <Image
        source={require("../../../assets/coin_chest_bg.webp")}
        style={styles.background}
      />

      {/* partículas */}
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.particle,
            {
              transform: [
                { translateY: p },
                { translateX: Math.random() * width },
              ],
            },
          ]}
        />
      ))}

      <View style={styles.overlay}>
        <Text style={styles.title}>🪙 COIN FLIP</Text>

        {/* ⭐ CARTERA */}
        <View style={styles.balanceBox}>
          <Ionicons name="wallet" size={18} color="#FFD700" />
          <Text style={styles.balanceText}>{balance} CR</Text>
        </View>

        {/* Elección CARA / CRUZ */}
        <View style={styles.choiceRow}>
          <TouchableOpacity
            style={[styles.choiceButton, choice === "cara" && styles.choiceSelected]}
            onPress={() => !flipping && setChoice("cara")}
          >
            <Text style={styles.choiceText}>CARA</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.choiceButton, choice === "cruz" && styles.choiceSelected]}
            onPress={() => !flipping && setChoice("cruz")}
          >
            <Text style={styles.choiceText}>CRUZ</Text>
          </TouchableOpacity>
        </View>

        {/* Moneda girando */}
        <Animated.View style={[styles.coinContainer, { transform: [{ rotateY: rotation }] }]}>
          <Image
            source={
              side === "cruz"
                ? require("../../../assets/cruz.png")
                : require("../../../assets/cara.png")
            }
            style={styles.coin}
          />
        </Animated.View>

        {/* ⭐ BOTONES DE APUESTA */}
        <View style={styles.betRow}>
          <TouchableOpacity
            disabled={flipping}
            style={styles.betBtn}
            onPress={() => setBet(Math.max(10, bet - 10))}
          >
            <Text style={styles.betBtnTxt}>–</Text>
          </TouchableOpacity>

          <View style={styles.betDisplay}>
            <Text style={styles.betDisplayTxt}>{bet} CR</Text>
          </View>

          <TouchableOpacity
            disabled={flipping}
            style={styles.betBtn}
            onPress={() => setBet(bet + 10)}
          >
            <Text style={styles.betBtnTxt}>+</Text>
          </TouchableOpacity>
        </View>

        {/* BOTÓN DE LANZAR */}
        <TouchableOpacity
          style={[styles.button, flipping && { opacity: 0.6 }]}
          onPress={flipCoin}
          disabled={flipping}
        >
          <Ionicons name="refresh" size={22} color="#000" />
          <Text style={styles.buttonText}>{flipping ? "Lanzando..." : "Lanzar Moneda"}</Text>
        </TouchableOpacity>

        {/* RESULTADO */}
        {result && (
          <View
            style={[
              styles.resultBox,
              result.includes("ganaste") ? styles.resultWin : styles.resultLose,
            ]}
          >
            <Text
              style={[
                styles.resultText,
                result.includes("ganaste")
                  ? styles.resultTextWin
                  : styles.resultTextLose,
              ]}
            >
              {result}
            </Text>
          </View>
        )}

        {/* ⭐ Último resultado */}
        <Text style={styles.lastPrize}>
          Último premio: <Text style={{ color: "#FFD700" }}>{lastPrize}</Text>
        </Text>
      </View>
    </View>
  );
};

export default CoinToss;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  background: { position: "absolute", width: "100%", height: "100%" },

  overlay: { flex: 1, alignItems: "center", justifyContent: "center" },

  title: {
    fontSize: 36,
    color: "#FFD700",
    fontWeight: "900",
    marginBottom: 10,
  },

  balanceBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#000",
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#FFD700",
    marginBottom: 20,
  },
  balanceText: {
    color: "#FFD700",
    fontSize: 16,
    marginLeft: 6,
    fontWeight: "800",
  },

  choiceRow: {
    flexDirection: "row",
    gap: 20,
    marginBottom: 20,
  },
  choiceButton: {
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  choiceSelected: {
    backgroundColor: "#FFD700",
  },
  choiceText: { color: "#fff", fontWeight: "800" },

  coinContainer: { width: 180, height: 180, marginBottom: 30 },
  coin: { width: "100%", height: "100%", resizeMode: "contain" },

  button: {
    flexDirection: "row",
    backgroundColor: "#FFD700",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 30,
    alignItems: "center",
    gap: 10,
    marginTop: 15,
  },
  buttonText: { color: "#000", fontWeight: "900", fontSize: 18 },

  betRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 25,
    marginBottom: 15,
  },
  betBtn: {
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  betBtnTxt: { fontSize: 26, fontWeight: "900", color: "#000" },

  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 10,
    paddingHorizontal: 35,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  betDisplayTxt: {
    fontSize: 22,
    fontWeight: "900",
    color: "#FFD700",
  },

  resultBox: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderWidth: 2,
    maxWidth: "80%",
  },
  resultWin: { borderColor: "#00E676" },
  resultLose: { borderColor: "#FF5252" },

  resultText: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  resultTextWin: { color: "#00E676" },
  resultTextLose: { color: "#FF5252" },

  lastPrize: {
    marginTop: 14,
    fontSize: 16,
    color: "#fff",
    fontWeight: "700",
  },

  particle: {
    position: "absolute",
    width: 8,
    height: 8,
    backgroundColor: "gold",
    borderRadius: 4,
  },
});
