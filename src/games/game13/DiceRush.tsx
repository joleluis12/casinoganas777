import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  BackHandler,
  Easing,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const SUM_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const DiceRush = ({ navigation }: any) => {
  const { user } = useAuth();

  const [bet, setBet] = useState(50);   // ⭐ APUESTA DINÁMICA

  const [dice1, setDice1] = useState(1);
  const [dice2, setDice2] = useState(1);
  const [rolling, setRolling] = useState(false);

  const rotateAnim = useRef(new Animated.Value(0)).current;
  const dropAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const resultAnim = useRef(new Animated.Value(0)).current;
  const [resultText, setResultText] = useState("");
  const [resultColor, setResultColor] = useState("#00FF7F");

  const [selectedSums, setSelectedSums] = useState<number[]>([6, 7, 8]);

  const [lastSum, setLastSum] = useState<number | null>(null);
  const [lastWin, setLastWin] = useState<number>(0);

  const [balance, setBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(true);

  // Bloquear botón físico mientras lanzas
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (rolling) {
        Alert.alert("⛔", "No puedes salir mientras los dados están rodando.");
        return true;
      }
      return false;
    });

    return () => back.remove();
  }, [rolling]);

  // Cargar saldo
  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      try {
        const data = await getUserBalance(user.id);
        setBalance(Number(data.balance || 0));
      } catch {
        Alert.alert("Error", "No se pudo cargar tu saldo.");
      } finally {
        setLoadingBalance(false);
      }
    };
    load();
  }, [user?.id]);

  const toggleSum = (sum: number) => {
    setSelectedSums((prev) => {
      if (prev.includes(sum)) return prev.filter((n) => n !== sum);
      if (prev.length >= 3) return prev;
      return [...prev, sum].sort((a, b) => a - b);
    });
  };

  // Popup ganaste / perdiste
  const triggerResult = (text: string, color: string) => {
    setResultText(text);
    setResultColor(color);

    Animated.sequence([
      Animated.timing(resultAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.delay(800),
      Animated.timing(resultAnim, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const rollDice = async () => {
    if (rolling) return;

    if (!user) {
      Alert.alert("Sesión requerida", "Debes iniciar sesión para jugar.");
      return;
    }

    if (selectedSums.length === 0) {
      Alert.alert("Selecciona", "Debes elegir entre 1 y 3 sumas.");
      return;
    }

    try {
      setRolling(true);

      const data = await getUserBalance(user.id);
      let currentBalance = Number(data.balance || 0);

      if (currentBalance < bet) {
        Alert.alert("Sin saldo", `Necesitas al menos ${bet} créditos.`);
        setRolling(false);
        return;
      }

      dropAnim.setValue(-200);
      shakeAnim.setValue(0);
      rotateAnim.setValue(0);

      Animated.parallel([
        Animated.timing(dropAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.bounce,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.timing(rotateAnim, {
            toValue: 1,
            duration: 400,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          { iterations: 3 }
        ),
        Animated.sequence([
          Animated.timing(shakeAnim, {
            toValue: 10,
            duration: 70,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: -10,
            duration: 70,
            useNativeDriver: true,
          }),
          Animated.timing(shakeAnim, {
            toValue: 0,
            duration: 70,
            useNativeDriver: true,
          }),
        ]),
      ]).start();

      let ticks = 16;
      const interval = setInterval(() => {
        setDice1(Math.floor(Math.random() * 6) + 1);
        setDice2(Math.floor(Math.random() * 6) + 1);
        ticks--;
        if (ticks <= 0) clearInterval(interval);
      }, 60);

      setTimeout(async () => {
        const final1 = Math.floor(Math.random() * 6) + 1;
        const final2 = Math.floor(Math.random() * 6) + 1;

        setDice1(final1);
        setDice2(final2);

        const sum = final1 + final2;
        setLastSum(sum);

        let reward = selectedSums.includes(sum) ? bet * 3 : 0;
        const newBalance = currentBalance - bet + reward;

        await updateUserBalance(user.id, newBalance, bet, reward);
        setBalance(newBalance);
        setLastWin(reward);

        if (reward > 0) {
          triggerResult(`🎉 La suma fue ${sum}. Ganaste ${reward} créditos!`, "#00FF7F");
        } else {
          triggerResult(`❌ La suma fue ${sum}. Sin premio 🍀`, "#FF4D4D");
        }

        setRolling(false);
      }, 1300);
    } catch (error) {
      Alert.alert("Error", "No se pudo procesar la tirada.");
      setRolling(false);
    }
  };

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <LinearGradient
      colors={["#050505", "#121212", "#050505"]}
      style={styles.container}
    >
      {/* Popup */}
      <Animated.View
        style={[
          styles.resultPopup,
          {
            opacity: resultAnim,
            transform: [
              {
                scale: resultAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1],
                }),
              },
            ],
            borderColor: resultColor,
          },
        ]}
      >
        <Text style={[styles.resultPopupText, { color: resultColor }]}>
          {resultText}
        </Text>
      </Animated.View>

      {/* Header */}
      <View style={styles.appBar}>
        <TouchableOpacity onPress={() => navigation.navigate("Home")}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.balancePill}>
          <Ionicons name="wallet" size={18} color="#FFD700" />
          <Text style={styles.balancePillText}>
            {loadingBalance ? "..." : balance.toFixed(0)}
          </Text>
        </View>
      </View>

      <Text style={styles.title}>DICE RUSH</Text>

      {/* Selector de sumas */}
      <View style={styles.selectorBox}>
        <Text style={styles.selectorLabel}>Selecciona hasta 3 sumas:</Text>

        <View style={styles.chipsGrid}>
          {SUM_OPTIONS.map((num) => {
            const sel = selectedSums.includes(num);
            return (
              <TouchableOpacity
                key={num}
                style={[styles.chip, sel && styles.chipSelected]}
                onPress={() => !rolling && toggleSum(num)}
              >
                <Text style={[styles.chipText, sel && { color: "#000" }]}>
                  {num}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Mesa */}
      <View style={styles.tableWrapper}>
        <LinearGradient
          colors={["#013220", "#024d32", "#013220"]}
          style={styles.table}
        >
          <Animated.View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              gap: 20,
              transform: [
                { translateY: dropAnim },
                { translateX: shakeAnim },
                { rotate: rotateInterpolate },
              ],
            }}
          >
            <LinearGradient colors={["#111", "#000"]} style={styles.diceBox}>
              <View style={styles.diceFace}>
                <Text style={styles.diceNumber}>{dice1}</Text>
              </View>
            </LinearGradient>

            <LinearGradient colors={["#111", "#000"]} style={styles.diceBox}>
              <View style={styles.diceFace}>
                <Text style={styles.diceNumber}>{dice2}</Text>
              </View>
            </LinearGradient>
          </Animated.View>
        </LinearGradient>
      </View>

      {/* Info */}
      <View style={styles.infoRow}>
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Apuesta</Text>
          <Text style={styles.infoValue}>{bet} CR</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Última suma</Text>
          <Text style={styles.infoValue}>{lastSum ?? "-"}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Premio</Text>
          <Text style={[styles.infoValue, lastWin > 0 && { color: "#00FF7F" }]}>
            {lastWin}
          </Text>
        </View>
      </View>

      {/* ⭐ BOTONES DE APUESTA */}
      <View style={styles.betRow}>
        <TouchableOpacity
          disabled={rolling}
          style={styles.betBtn}
          onPress={() => setBet(Math.max(10, bet - 10))}
        >
          <Text style={styles.betBtnTxt}>–</Text>
        </TouchableOpacity>

        <View style={styles.betDisplay}>
          <Text style={styles.betDisplayTxt}>{bet} CR</Text>
        </View>

        <TouchableOpacity
          disabled={rolling}
          style={styles.betBtn}
          onPress={() => setBet(bet + 10)}
        >
          <Text style={styles.betBtnTxt}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Botón grande */}
      <TouchableOpacity
        disabled={rolling}
        onPress={rollDice}
        style={[styles.playButton, rolling && { opacity: 0.6 }]}
      >
        <LinearGradient
          colors={rolling ? ["#777", "#555"] : ["#FFD700", "#FFB300"]}
          style={styles.playBtnGradient}
        >
          <Ionicons name="play" size={20} color="#000" />
          <Text style={styles.playBtnText}>
            {rolling ? "LANZANDO..." : "LANZAR"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    </LinearGradient>
  );
};

export default DiceRush;

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50 },

  resultPopup: {
    position: "absolute",
    top: 20,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    zIndex: 50,
  },
  resultPopupText: { fontSize: 14, fontWeight: "900" },

  appBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  balancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,215,0,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,215,0,0.4)",
    gap: 5,
  },
  balancePillText: { fontSize: 14, color: "#FFD700", fontWeight: "800" },

  title: {
    color: "#FFD700",
    fontSize: 32,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 14,
  },

  selectorBox: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  selectorLabel: { color: "#AAA", fontSize: 12, marginBottom: 10 },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },
  chip: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  chipSelected: {
    backgroundColor: "#FFD700",
    borderColor: "#FFD700",
  },
  chipText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  tableWrapper: { marginHorizontal: 20, marginBottom: 20 },
  table: {
    borderRadius: 20,
    padding: 30,
    borderWidth: 3,
    borderColor: "#0B3B2E",
    shadowColor: "#0B3B2E",
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },

  diceBox: {
    width: 90,
    height: 90,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#FFD700",
    justifyContent: "center",
    alignItems: "center",
  },
  diceFace: {
    justifyContent: "center",
    alignItems: "center",
    flex: 1,
  },
  diceNumber: {
    fontSize: 48,
    color: "#FFD700",
    fontWeight: "900",
    textShadowColor: "rgba(255,215,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginBottom: 10,
  },
  infoCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 14,
    padding: 12,
    flex: 1,
    marginHorizontal: 4,
    alignItems: "center",
  },
  infoLabel: { color: "#AAA", fontSize: 10, marginBottom: 4 },
  infoValue: { color: "#FFF", fontSize: 18, fontWeight: "900" },

  betRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 25,
    marginBottom: 20,
  },
  betBtn: {
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  betBtnTxt: { fontSize: 30, fontWeight: "900", color: "#000" },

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

  playButton: {
    marginHorizontal: 20,
    overflow: "hidden",
    borderRadius: 30,
    marginBottom: 30,
  },
  playBtnGradient: {
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  playBtnText: {
    fontSize: 16,
    color: "#000",
    fontWeight: "900",
  },
});
