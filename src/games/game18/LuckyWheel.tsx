import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  ImageBackground,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateBalance } from "../../Apis/supabase";

type Segment = {
  label: string;
  multiplier: number;
  color: string;
  probabilityWeight: number;
};

const SEGMENTS: Segment[] = [
  { label: "x0", multiplier: 0, color: "#FF5252", probabilityWeight: 25 },
  { label: "x0.5", multiplier: 0.5, color: "#FF9800", probabilityWeight: 20 },
  { label: "x1", multiplier: 1, color: "#FFC107", probabilityWeight: 18 },
  { label: "x2", multiplier: 2, color: "#4CAF50", probabilityWeight: 15 },
  { label: "x3", multiplier: 3, color: "#29B6F6", probabilityWeight: 10 },
  { label: "x5", multiplier: 5, color: "#AB47BC", probabilityWeight: 7 },
  { label: "x10", multiplier: 10, color: "#FFD700", probabilityWeight: 5 },
];

const LuckyWheel = ({ navigation }: any) => {
  const { user } = useAuth();

  const [spinAnim] = useState(new Animated.Value(0));
  const [spinning, setSpinning] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);
  const [lastMultiplier, setLastMultiplier] = useState<number | null>(null);
  const [credits, setCredits] = useState(0);

  const [bet, setBet] = useState(20); 
  const sliceAngle = 360 / SEGMENTS.length;


  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const data = await getUserBalance(user.id);
      setCredits(Number(data.balance || 0));
    };
    load();
  }, []);

  useEffect(() => {
    const backAction = () => {
      if (spinning) {
        Alert.alert("⛔", "No puedes salir mientras la ruleta está girando.");
        return true;
      }
      return false;
    };
    const handler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => handler.remove();
  }, [spinning]);

  const pickWeightedIndex = () => {
    const totalWeight = SEGMENTS.reduce(
      (sum, seg) => sum + seg.probabilityWeight,
      0
    );
    const rnd = Math.random() * totalWeight;
    let acc = 0;
    for (let i = 0; i < SEGMENTS.length; i++) {
      acc += SEGMENTS[i].probabilityWeight;
      if (rnd <= acc) return i;
    }
    return SEGMENTS.length - 1;
  };

  const handleSpin = async () => {
    if (spinning) return;
    if (!user) {
      Alert.alert("Error", "Debes iniciar sesión para jugar.");
      return;
    }

    setSpinning(true);
    setResultText(null);

    const balanceData = await getUserBalance(user.id);
    const currentBalance = Number(balanceData.balance || 0);

    if (currentBalance < bet) {
      Alert.alert("Saldo insuficiente", `Tu apuesta es de $${bet}`);
      setSpinning(false);
      return;
    }

    const winnerIndex = pickWeightedIndex();
    const winnerSegment = SEGMENTS[winnerIndex];

    const winAmount = bet * winnerSegment.multiplier;
    const netChange = winAmount - bet;
    const newBalance = currentBalance + netChange;

    setLastMultiplier(winnerSegment.multiplier);

    const randomExtraSpins = 4 + Math.floor(Math.random() * 3);
    const targetRotation =
      randomExtraSpins * 360 + winnerIndex * sliceAngle + sliceAngle / 2;

    Animated.timing(spinAnim, {
      toValue: targetRotation,
      duration: 4000,
      useNativeDriver: true,
    }).start(async () => {
      await updateBalance(user.id, newBalance);
      setCredits(newBalance);

      if (winnerSegment.multiplier === 0) {
        setResultText(`Perdiste tu apuesta de $${bet} 😢`);
      } else {
        setResultText(`¡Ganaste $${winAmount.toFixed(2)}! 🎉`);
      }

      setSpinning(false);
    });
  };

  return (
    <ImageBackground
      source={require("../../../assets/ruleta.jpg")}
      style={styles.bg}
      resizeMode="contain"
      imageStyle={styles.bgImage}
    >

      <View style={styles.walletBox}>
        <Ionicons name="wallet" size={22} color="#FFD700" />
        <Text style={styles.walletText}>${credits.toLocaleString()}</Text>
      </View>

      <Text style={styles.title}>Lucky Wheel</Text>
      <Text style={styles.subtitle}>Apuesta: ${bet}</Text>

      <View style={styles.pointerContainer}>
        <View style={styles.pointerDown} />
      </View>

      <Animated.View
        style={[
          styles.wheel,
          {
            transform: [
              {
                rotate: spinAnim.interpolate({
                  inputRange: [0, 360],
                  outputRange: ["0deg", "360deg"],
                }),
              },
            ],
          },
        ]}
      >
        {SEGMENTS.map((seg, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              { transform: [{ rotate: `${index * sliceAngle}deg` }] },
            ]}
          >
            <View
              style={[
                styles.segmentLabelContainer,
                { backgroundColor: seg.color },
              ]}
            >
              <Text style={styles.segmentLabel}>{seg.label}</Text>
            </View>
          </View>
        ))}
      </Animated.View>

      <View style={styles.betRow}>
        <TouchableOpacity
          onPress={() => setBet(Math.max(10, bet - 10))}
          style={styles.betBtn}
        >
          <Text style={styles.betBtnTxt}>-10</Text>
        </TouchableOpacity>

        <View style={styles.betDisplay}>
          <Text style={styles.betDisplayTxt}>${bet}</Text>
        </View>

        <TouchableOpacity
          onPress={() => setBet(bet + 10)}
          style={styles.betBtn}
        >
          <Text style={styles.betBtnTxt}>+10</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.button, spinning && { opacity: 0.6 }]}
        onPress={handleSpin}
        disabled={spinning}
      >
        <Ionicons name="refresh" size={22} color="#000" />
        <Text style={styles.buttonText}>{spinning ? "Girando..." : "Girar"}</Text>
      </TouchableOpacity>

      <Text style={styles.lastWin}>
        Último premio:{" "}
        <Text style={{ color: lastMultiplier ? "#00E676" : "#FF5252" }}>
          x{lastMultiplier ?? 0}
        </Text>
      </Text>

      {resultText && (
        <View style={styles.resultBox}>
          <Text style={styles.resultText}>{resultText}</Text>
        </View>
      )}
    </ImageBackground>
  );
};

export default LuckyWheel;

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
  },
  bgImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    position: "absolute",
  },

  walletBox: {
    position: "absolute",
    top: 50,
    right: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#FFD700",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  walletText: {
    color: "#FFD700",
    fontSize: 18,
    fontWeight: "900",
  },

  title: {
    fontSize: 26,
    color: "#FFD700",
    fontWeight: "800",
    marginTop: 80,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: "#fff",
    marginBottom: 14,
  },

  pointerContainer: {
    marginTop: 10,
    zIndex: 10,
  },
  pointerDown: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 20,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#FFD700",
  },

  wheel: {
    width: 280,
    height: 280,
    borderRadius: 999,
    borderWidth: 4,
    borderColor: "#FFD700",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginTop: 10,
    marginBottom: 20,
  },

  segment: {
    position: "absolute",
    width: "100%",
    height: "100%",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  segmentLabelContainer: {
    marginTop: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  segmentLabel: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },

  betRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginBottom: 20,
  },
  betBtn: {
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  betBtnTxt: {
    fontWeight: "900",
    fontSize: 16,
    color: "#000",
  },
  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 10,
    paddingHorizontal: 25,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  betDisplayTxt: {
    fontSize: 20,
    fontWeight: "900",
    color: "#FFD700",
  },

  button: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFD700",
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 30,
    gap: 8,
  },
  buttonText: {
    color: "#000",
    fontWeight: "800",
    fontSize: 16,
  },

  lastWin: {
    marginTop: 20,
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },

  resultBox: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#FFD700",
    maxWidth: "80%",
    alignSelf: "center",
  },
  resultText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "900",
    textAlign: "center",
  },
});
