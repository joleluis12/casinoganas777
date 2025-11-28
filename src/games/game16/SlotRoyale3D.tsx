import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Image,
  Alert,
  BackHandler,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

/* GEMS */
const icons = [
  require("../../../assets/gema1.png"),
  require("../../../assets/gema2.png"),
  require("../../../assets/gema3.png"),
  require("../../../assets/gema4.png"),
  require("../../../assets/gema5.png"),
];

const SlotRoyale3D = () => {
  const { user } = useAuth();
  const [spinning, setSpinning] = useState(false);
  const [reels, setReels] = useState([0, 1, 2]);
  const [result, setResult] = useState<string | null>(null);
  const [lastWin, setLastWin] = useState(0);
  const [credits, setCredits] = useState(0);

  const spinAnim = useRef(new Animated.Value(0)).current;

  // Load balance
  const loadBalance = async () => {
    if (!user) return;
    const d = await getUserBalance(user.id);
    setCredits(Number(d.balance || 0));
  };

  React.useEffect(() => {
    loadBalance();
  }, []);

  React.useEffect(() => {
    const backAction = () => {
      if (spinning) {
        Alert.alert("⛔", "Espera a que el giro termine.");
        return true;
      }
      return false;
    };
    const handler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => handler.remove();
  }, [spinning]);
  
  const spin = async () => {
    if (spinning || !user) return;
    setSpinning(true);
    setResult(null);

    const bet = 100;
    const data = await getUserBalance(user.id);
    let currentBalance = data.balance;

    if (currentBalance < bet) {
      Alert.alert("Saldo insuficiente", "Recarga créditos para seguir jugando.");
      setSpinning(false);
      return;
    }

    // Animation
    Animated.sequence([
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(spinAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    const newReels = [
      Math.floor(Math.random() * 5),
      Math.floor(Math.random() * 5),
      Math.floor(Math.random() * 5),
    ];
    setReels(newReels);

    let reward = 0;
    if (newReels[0] === newReels[1] && newReels[1] === newReels[2]) reward = 500;
    else if (newReels[0] === newReels[1] || newReels[1] === newReels[2])
      reward = 150;

    const winAmount = reward - bet;
    const newBalance = currentBalance + winAmount;

    setTimeout(async () => {
      await updateUserBalance(user.id, newBalance, bet, reward);
      setCredits(newBalance);

      if (reward > 0) {
        setResult(`🎉 ¡Ganaste $${reward}!`);
      } else {
        setResult("😢 No hubo suerte esta vez");
      }

      setLastWin(reward);
      setSpinning(false);
    }, 800);
  };

  return (
    <LinearGradient colors={["#0a0a0a", "#1a1a1a", "#000"]} style={styles.container}>
      
      {/* 💰 Wallet */}
      <View style={styles.walletBox}>
        <Ionicons name="wallet" size={24} color="#FFD700" />
        <Text style={styles.walletText}>${credits.toLocaleString()}</Text>
      </View>

      <Text style={styles.title}> Slot Royale 3D</Text>

      {/* SLOT */}
      <Animated.View
        style={[
          styles.slotContainer,
          {
            transform: [
              {
                rotateX: spinAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "360deg"],
                }),
              },
            ],
          },
        ]}
      >
        {reels.map((i, idx) => (
          <Image key={idx} source={icons[i]} style={styles.icon} />
        ))}
      </Animated.View>

      {/* BUTTON */}
      <TouchableOpacity
        style={[styles.button, spinning && { opacity: 0.5 }]}
        onPress={spin}
        disabled={spinning}
      >
        <Ionicons name="refresh" size={22} color="#000" />
        <Text style={styles.buttonText}>{spinning ? "Girando..." : "Girar"}</Text>
      </TouchableOpacity>

      {/* RESULT */}
      {result && <Text style={styles.result}>{result}</Text>}

      {/* 🏆 Último premio */}
      <Text style={styles.lastPrizeText}>
        Último premio:{" "}
        <Text style={{ color: "#00E676", fontWeight: "900" }}>
          ${lastWin}
        </Text>
      </Text>

      {/* 📜 TABLA DE PREMIOS */}
      <View style={styles.prizeTable}>
        <Text style={styles.prizeTitle}>Premios disponibles:</Text>

        <View style={styles.prizeRow}>
          <Text style={styles.prizeText}>⭕ 3 gemas iguales</Text>
          <Text style={styles.prizeAmount}>$500</Text>
        </View>

        <View style={styles.prizeRow}>
          <Text style={styles.prizeText}>⭕ 2 consecutivas iguales</Text>
          <Text style={styles.prizeAmount}>$150</Text>
        </View>

        <View style={styles.prizeRow}>
          <Text style={styles.prizeText}>⭕ Sin coincidencias</Text>
          <Text style={styles.prizeAmount}>$0</Text>
        </View>
      </View>

    </LinearGradient>
  );
};

export default SlotRoyale3D;

/* =======================
   STYLES
======================= */
const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center" },

  title: {
    fontSize: 26,
    color: "#FFD700",
    fontWeight: "700",
    marginTop: 40,
    marginBottom: 30,
  },

  /* Wallet */
  walletBox: {
    position: "absolute",
    top: 40,
    right: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#FFD700",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  walletText: {
    color: "#FFD700",
    fontSize: 18,
    fontWeight: "900",
  },

  /* Slot */
  slotContainer: {
    flexDirection: "row",
    backgroundColor: "#222",
    borderWidth: 3,
    borderColor: "#FFD700",
    borderRadius: 16,
    padding: 16,
    marginBottom: 40,
  },

  icon: {
    width: 80,
    height: 80,
    marginHorizontal: 6,
    resizeMode: "contain",
  },

  button: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFD700",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 30,
    gap: 8,
  },

  buttonText: {
    color: "#000",
    fontWeight: "700",
  },

  result: {
    fontSize: 18,
    color: "#fff",
    marginTop: 25,
    textAlign: "center",
  },

  lastPrizeText: {
    marginTop: 18,
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },

  /* TABLE */
  prizeTable: {
    marginTop: 30,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "rgba(255,215,0,0.45)",
    width: "85%",
  },

  prizeTitle: {
    color: "#FFD700",
    fontWeight: "900",
    fontSize: 18,
    textAlign: "center",
    marginBottom: 12,
  },

  prizeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },

  prizeText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  prizeAmount: {
    color: "#00E676",
    fontWeight: "900",
    fontSize: 16,
  },
});
