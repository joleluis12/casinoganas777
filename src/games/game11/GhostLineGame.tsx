import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Animated,
  Dimensions,
  StatusBar,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

// Supabase
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ROWS = 3;
const COLS = 5;
const TOTAL_CELLS = ROWS * COLS;
const BOMBS = 3;

type ResultType = "idle" | "playing" | "win" | "lose";

export default function GhostLineGame() {
  const navigation = useNavigation();
  const { user } = useAuth();

  const [credits, setCredits] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const [bet, setBet] = useState<number>(10);
  const [inRound, setInRound] = useState<boolean>(false);
  const [currentBet, setCurrentBet] = useState<number>(0);

  const [bombs, setBombs] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>(
    Array(TOTAL_CELLS).fill(false)
  );

  const [safeRevealed, setSafeRevealed] = useState<number>(0);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [result, setResult] = useState<ResultType>("idle");

  const floatAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const cellAnims = useRef(
    Array.from({ length: TOTAL_CELLS }, () => new Animated.Value(1))
  ).current;

  /* ========================
     LOAD BALANCE
  ==========================*/
  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      try {
        const data = await getUserBalance(user.id);
        setCredits(Number(data.balance || 0));
      } catch (e) {
        console.log("Error balance:", e);
      }
      setLoading(false);
    };
    load();
  }, [user?.id]);

  /* ========================
     BLOCK EXIT
  ==========================*/
  useEffect(() => {
    const sub = navigation.addListener("beforeRemove", (e) => {
      if (!inRound) return;
      e.preventDefault();
      Alert.alert("⛔ Ronda activa", "No puedes salir durante la ronda.");
    });
    return sub;
  }, [navigation, inRound]);

  /* ========================
     GLOBAL ANIMATIONS
  ==========================*/
  useEffect(() => {
    StatusBar.setBarStyle("light-content");

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  /* ========================
     BOMBS RNG
  ==========================*/
  const generateBombs = () => {
    const set = new Set<number>();
    while (set.size < BOMBS) {
      set.add(Math.floor(Math.random() * TOTAL_CELLS));
    }
    return Array.from(set);
  };

  /* ========================
     START ROUND
  ==========================*/
  const startRound = async () => {
    if (inRound || loading) return;

    if (bet > credits) {
      Alert.alert("Créditos insuficientes");
      return;
    }

    const newBalance = credits - bet;
    setCredits(newBalance);

    if (user?.id) {
      await updateUserBalance(user.id, newBalance, bet, 0);
    }

    setBombs(generateBombs());
    setRevealed(Array(TOTAL_CELLS).fill(false));
    setSafeRevealed(0);
    setMultiplier(1);
    setCurrentBet(bet);
    setInRound(true);
    setResult("playing");

    cellAnims.forEach((a) => a.setValue(1));
  };

  /* ========================
     ANIMATE CELL
  ==========================*/
  const animateCell = (index: number) => {
    Animated.sequence([
      Animated.timing(cellAnims[index], {
        toValue: 0.85,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(cellAnims[index], {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start();
  };

  /* ========================
     CELL PRESS
  ==========================*/
  const handleCellPress = (index: number) => {
    if (!inRound || revealed[index]) return;

    animateCell(index);

    const newReveal = [...revealed];
    newReveal[index] = true;
    setRevealed(newReveal);

    const isBomb = bombs.includes(index);

    if (isBomb) {
      setResult("lose");
      setInRound(false);

      bombs.forEach((b) => (newReveal[b] = true));
      setRevealed([...newReveal]);

      setTimeout(() => {
        Alert.alert("💥 Bomba", "Perdiste tu apuesta.");
      }, 200);

      return;
    }

    const safe = safeRevealed + 1;
    setSafeRevealed(safe);

    const mult = Number((1 + safe * 0.35).toFixed(2));
    setMultiplier(mult);

    if (safe >= TOTAL_CELLS - BOMBS) handleCashout(true);
  };

  /* ========================
     CASHOUT
  ==========================*/
  const handleCashout = async (auto = false) => {
    if (!inRound) return;

    const win = Math.floor(currentBet * multiplier);
    const newBalance = credits + win;

    setCredits(newBalance);
    setInRound(false);
    setResult("win");

    if (!auto) {
      Alert.alert(
        "🎉 Ganancia",
        `Apuesta: $${currentBet}\nMulti: x${multiplier}\nGanaste $${win}`
      );
    }

    if (user?.id) {
      await updateUserBalance(user.id, newBalance, currentBet, win);
    }
  };

  /* ========================
     ONLY BUTTONS: -10 / +10
  ==========================*/
  const handleAdjustBet = (amount: number) => {
    if (inRound) return;
    setBet((prev) =>
      Math.max(10, Math.min(prev + amount, credits > 0 ? credits : 999999))
    );
  };

  const CELL_SIZE = (SCREEN_WIDTH - 80) / COLS;
  const potentialCashout = inRound ? Math.floor(currentBet * multiplier) : 0;

  if (loading) {
    return (
      <View style={styles.loading}>
        <Text style={{ color: "#fff", fontSize: 20 }}>Cargando...</Text>
      </View>
    );
  }

  /* ========================
          UI
  ==========================*/
  return (
    <View style={{ flex: 1, backgroundColor: "#0a0a0f" }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <LinearGradient
          colors={["#0a0a0f", "#111", "#1a1a2e"]}
          style={styles.gradient}
        >
          {/* HEADER */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <LinearGradient colors={["#ff6b35", "#f7931e"]} style={styles.back}>
                <Ionicons name="arrow-back" size={24} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>

            <LinearGradient
              colors={["#ffd700", "#fff099"]}
              style={styles.balance}
            >
              <Ionicons name="wallet" size={20} color="#000" />
              <Text style={styles.balanceText}>{credits}</Text>
            </LinearGradient>

            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  "Cómo jugar",
                  "Destapa casillas seguras\nEvita bombas\nCada segura sube el multiplicador\n3 bombas ocultas"
                )
              }
            >
              <LinearGradient colors={["#4a90e2", "#357abd"]} style={styles.info}>
                <Ionicons name="information-circle" size={24} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* TITLE */}
          <Text style={styles.title}>💣 GHOST LINE</Text>
          <Text style={styles.subtitle}>Juego de Bombas</Text>

          {/* STATUS CARD */}
          {!inRound ? (
            <LinearGradient colors={["#1e293b", "#334155"]} style={styles.state}>
              <View style={{ alignItems: "center" }}>
                {result === "win" && (
                  <>
                    <Text style={styles.resultEmoji}>🎉</Text>
                    <Text style={styles.resultTitle}>¡GANASTE!</Text>
                  </>
                )}

                {result === "lose" && (
                  <>
                    <Text style={styles.resultEmoji}>💥</Text>
                    <Text style={styles.resultTitle}>BOMBA</Text>
                  </>
                )}

                {result === "idle" && (
                  <>
                    <Text style={styles.resultEmoji}>🎮</Text>
                    <Text style={styles.resultTitle}>LISTO PARA JUGAR</Text>
                  </>
                )}
              </View>
            </LinearGradient>
          ) : (
            <LinearGradient colors={["#1e293b", "#334155"]} style={styles.state}>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>APUESTA</Text>
                  <Text style={styles.statValue}>${currentBet}</Text>
                </View>

                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>MULTI</Text>
                  <Text style={[styles.statValue, { color: "#22c55e" }]}>
                    x{multiplier}
                  </Text>
                </View>

                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>SEGURAS</Text>
                  <Text style={styles.statValue}>
                    {safeRevealed}/{TOTAL_CELLS - BOMBS}
                  </Text>
                </View>
              </View>

              <View style={{ alignItems: "center", marginTop: 14 }}>
                <Text style={{ color: "#fbbf24", fontSize: 12 }}>
                  PUEDES GANAR
                </Text>
                <Text style={{ color: "#fbbf24", fontSize: 28, fontWeight: "900" }}>
                  ${potentialCashout}
                </Text>
              </View>
            </LinearGradient>
          )}

          {/* ======================
                BET BUTTONS
          =======================*/}
          {!inRound && (
            <View style={styles.betControls}>
              <TouchableOpacity
                onPress={() => handleAdjustBet(-10)}
                style={styles.betButton}
              >
                <LinearGradient colors={["#2d3748", "#1a202c"]} style={styles.betBtnGrad}>
                  <Text style={styles.betBtnText}>-10</Text>
                </LinearGradient>
              </TouchableOpacity>

              <LinearGradient colors={["#ff6b35", "#f7931e"]} style={styles.betDisplay}>
                <Text style={styles.betDisplayText}>${bet}</Text>
              </LinearGradient>

              <TouchableOpacity
                onPress={() => handleAdjustBet(10)}
                style={styles.betButton}
              >
                <LinearGradient colors={["#2d3748", "#1a202c"]} style={styles.betBtnGrad}>
                  <Text style={styles.betBtnText}>+10</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          {/* GRID */}
          <View style={{ alignItems: "center", marginTop: 20 }}>
            <Text style={styles.gridTitle}>
              {BOMBS} BOMBAS — {TOTAL_CELLS} CASILLAS
            </Text>

            <View style={[styles.grid, { width: COLS * (CELL_SIZE + 8) }]}>
              {Array.from({ length: TOTAL_CELLS }).map((_, index) => {
                const isRevealed = revealed[index];
                const isBomb = bombs.includes(index);

                let colors: [string, string] = ["#2d3748", "#1a202c"];
                let content = <Text style={styles.q}>?</Text>;

                if (isRevealed && isBomb) {
                  colors = ["#dc2626", "#7f1d1d"];
                  content = <Text style={styles.emoji}>💣</Text>;
                } else if (isRevealed) {
                  colors = ["#10b981", "#059669"];
                  content = <Text style={styles.emoji}>✨</Text>;
                }

                return (
                  <Animated.View
                    key={index}
                    style={{
                      transform: [{ scale: cellAnims[index] }],
                    }}
                  >
                    <TouchableOpacity
                      disabled={!inRound || isRevealed}
                      onPress={() => handleCellPress(index)}
                      style={[styles.cell, { width: CELL_SIZE, height: CELL_SIZE }]}
                    >
                      <LinearGradient colors={colors} style={styles.cellGrad}>
                        {content}
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                );
              })}
            </View>
          </View>

          {/* MAIN BUTTON */}
          <View style={{ marginTop: 20, marginBottom: 40 }}>
            {!inRound ? (
              <TouchableOpacity onPress={startRound} style={styles.mainButton}>
                <LinearGradient colors={["#22c55e", "#15803d"]} style={styles.mainBtnGrad}>
                  <Ionicons name="play" size={26} color="#fff" />
                  <Text style={styles.mainBtnText}>INICIAR RONDA</Text>
                </LinearGradient>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                disabled={safeRevealed === 0}
                onPress={() => handleCashout(false)}
                style={[
                  styles.mainButton,
                  safeRevealed === 0 && { opacity: 0.4 },
                ]}
              >
                <LinearGradient
                  colors={
                    safeRevealed === 0
                      ? ["#4b5563", "#374151"]
                      : ["#fbbf24", "#d97706"]
                  }
                  style={styles.mainBtnGrad}
                >
                  <Ionicons name="cash" size={26} color="#fff" />
                  <Text style={styles.mainBtnText}>
                    COBRAR ${potentialCashout}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </ScrollView>
    </View>
  );
}

/* ========================
        STYLES
=========================*/
const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },

  gradient: {
    paddingTop: 50,
    paddingHorizontal: 16,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  back: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },

  balance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },

  balanceText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#000",
  },

  info: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },

  title: {
    textAlign: "center",
    marginTop: 16,
    color: "#fff",
    fontSize: 32,
    fontWeight: "900",
  },

  subtitle: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: 14,
    marginBottom: 12,
  },

  state: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
  },

  resultEmoji: {
    fontSize: 60,
  },

  resultTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#fff",
  },

  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  statItem: {
    alignItems: "center",
    flex: 1,
  },

  statLabel: {
    color: "#94a3b8",
    fontSize: 10,
  },

  statValue: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "900",
  },

  betControls: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    alignItems: "center",
    marginBottom: 10,
  },

  betButton: {
    borderRadius: 10,
    overflow: "hidden",
  },

  betBtnGrad: {
    width: 60,
    paddingVertical: 12,
    alignItems: "center",
  },

  betBtnText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
  },

  betDisplay: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 10,
  },

  betDisplayText: {
    fontSize: 28,
    fontWeight: "900",
    color: "#fff",
  },

  gridTitle: {
    color: "#64748b",
    marginBottom: 10,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "rgba(30,41,59,0.5)",
  },

  cell: {
    borderRadius: 12,
    overflow: "hidden",
  },

  cellGrad: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  q: {
    fontSize: 30,
    color: "#475569",
    fontWeight: "900",
  },

  emoji: {
    fontSize: 34,
  },

  mainButton: {
    borderRadius: 16,
    overflow: "hidden",
  },

  mainBtnGrad: {
    paddingVertical: 18,
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },

  mainBtnText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#fff",
  },
});
