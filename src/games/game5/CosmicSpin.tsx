import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const { width, height } = Dimensions.get("window");

// 🌌 SÍMBOLOS CÓSMICOS con multiplicadores
const SYMBOLS = [
  { emoji: "🌌", multiplier: 10 },
  { emoji: "💎", multiplier: 8 },
  { emoji: "⭐", multiplier: 6 },
  { emoji: "🍀", multiplier: 5 },
  { emoji: "🎁", multiplier: 4 },
  { emoji: "🔔", multiplier: 3 },
  { emoji: "🍒", multiplier: 2 },
  { emoji: "🍋", multiplier: 2 },
  { emoji: "🍇", multiplier: 3 },
];

// 🌠 Fondo de estrellado animado
const StarField = () => {
  const stars = Array.from({ length: 40 }, (_, i) => {
    const fadeAnim = useRef(new Animated.Value(Math.random())).current;

    useEffect(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 1000 + Math.random() * 2000,
            useNativeDriver: true,
          }),
          Animated.timing(fadeAnim, {
            toValue: 0.2,
            duration: 1000 + Math.random() * 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }, []);

    return (
      <Animated.View
        key={i}
        style={[
          styles.star,
          {
            left: Math.random() * width,
            top: Math.random() * height,
            width: Math.random() * 3 + 1,
            height: Math.random() * 3 + 1,
            opacity: fadeAnim,
          },
        ]}
      />
    );
  });

  return <View style={StyleSheet.absoluteFillObject}>{stars}</View>;
};

// 🎮 Celda de reel individual
const CosmicReel = ({ symbol, spinning, isWinning }: any) => {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const [currentSymbol, setCurrentSymbol] = useState(symbol);

  useEffect(() => {
    if (spinning) {
      const interval = setInterval(() => {
        setCurrentSymbol(
          SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].emoji
        );
      }, 80);

      Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        })
      ).start();

      return () => clearInterval(interval);
    } else {
      spinAnim.setValue(0);
      setCurrentSymbol(symbol);
    }
  }, [spinning, symbol]);

  useEffect(() => {
    if (isWinning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      glowAnim.setValue(0);
    }
  }, [isWinning]);

  const translateY = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -30],
  });

  const scale = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });

  return (
    <Animated.View style={[styles.reelCell, { transform: [{ scale }] }]}>
      <LinearGradient
        colors={
          isWinning
            ? ["#FFD700", "#FFA500", "#FF8C00"]
            : ["#3a0ca3", "#4361ee", "#7209b7"]
        }
        style={styles.cellGradient}
      >
        <View style={[styles.innerGlow, { opacity: isWinning ? 0.6 : 0.3 }]} />

        <Animated.Text
          style={[
            styles.symbolText,
            { transform: [{ translateY }] },
          ]}
        >
          {currentSymbol}
        </Animated.Text>

        {isWinning && <View style={styles.winGlowBorder} />}
      </LinearGradient>
    </Animated.View>
  );
};

// ⭐ Nuevo header con íconos (planet/flame/star) BAJADO 30PX
const StatBox = ({ icon, label, value, color }: any) => {
  return (
    <LinearGradient colors={[color, "#2a0a5e"]} style={styles.statBox}>
      <View style={styles.statGradient}>
        <Ionicons name={icon} size={22} color="#fff" style={{ marginRight: 6 }} />

        <View style={styles.statContent}>
          <Text style={styles.statValue}>{value}</Text>
          <Text style={styles.statLabel}>{label}</Text>
        </View>
      </View>
    </LinearGradient>
  );
};

export default function CosmicSpin() {
  const navigation = useNavigation();
  const { user } = useAuth();

  const [balance, setBalance] = useState(0);
  const [bet, setBet] = useState(50);
  const [lines, setLines] = useState(5);
  const [spinning, setSpinning] = useState(false);
  const [reels, setReels] = useState<string[][]>([]);
  const [winAmount, setWinAmount] = useState(0);
  const [showWin, setShowWin] = useState(false);
  const [jackpot, setJackpot] = useState(false);
  const [winningPositions, setWinningPositions] = useState(new Set<string>());
  const [loading, setLoading] = useState(true);

  const winAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const jackpotAnim = useRef(new Animated.Value(0)).current;

  // Cargar balance + reels
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        if (user?.id) {
          const data = await getUserBalance(user.id);
          setBalance(data?.balance || 0);
        }
      } catch (e) {
        Alert.alert("Error", "No se pudo cargar tu balance");
      } finally {
        const initialReels = Array(5)
          .fill(null)
          .map(() =>
            Array(3)
              .fill(null)
              .map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].emoji)
          );
        setReels(initialReels);
        setLoading(false);
      }
    };
    loadInitialData();
  }, [user]);

  // Evitar salir mientras gira
  useEffect(() => {
    const sub = navigation.addListener("beforeRemove", (e: any) => {
      if (!spinning) return;

      e.preventDefault();

      Alert.alert(
        "Tirada en curso",
        "No puedes salir mientras la ruleta está girando.",
        [{ text: "OK", style: "cancel" }]
      );
    });

    return () => sub();
  }, [navigation, spinning]);
  const handleSpin = async () => {
    const totalBet = bet * lines;

    if (spinning) return;
    if (balance < totalBet) {
      Alert.alert("🚀 Sin Combustible", "No tienes suficientes CosmicCoins.");
      return;
    }

    setSpinning(true);
    const newBalance = balance - totalBet;
    setBalance(newBalance);
    setShowWin(false);
    setJackpot(false);
    setWinningPositions(new Set());

    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.85,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    setTimeout(async () => {
      const newReels = Array(5)
        .fill(null)
        .map(() =>
          Array(3)
            .fill(null)
            .map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].emoji)
        );

      setReels(newReels);
      setSpinning(false);

      const { win, isJackpot, positions } = calculateWin(newReels, bet, lines);

      if (win > 0) {
        setWinAmount(win);
        setBalance(newBalance + win);
        setShowWin(true);
        setWinningPositions(positions);

        if (isJackpot) {
          setJackpot(true);
          Animated.loop(
            Animated.timing(jackpotAnim, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: true,
            }),
            { iterations: 3 }
          ).start();
        }

        Animated.sequence([
          Animated.spring(winAnim, {
            toValue: 1,
            friction: 5,
            tension: 40,
            useNativeDriver: true,
          }),
          Animated.delay(2800),
          Animated.timing(winAnim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setShowWin(false);
          setWinningPositions(new Set());
        });
      }

      try {
        if (user?.id) {
          await updateUserBalance(user.id, newBalance + win, totalBet, win, {
            reels: newReels,
            lines,
          });
        }
      } catch (e) {
        console.log("Error actualizando balance:", e);
      }
    }, 2000);
  };

  // Algoritmo de ganancias
  const calculateWin = (reels: string[][], bet: number, lines: number) => {
    let totalWin = 0;
    let jackpot = false;
    const positions = new Set<string>();

    const paylines = [
      [1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0],
      [2, 2, 2, 2, 2],
      [0, 1, 2, 1, 0],
      [2, 1, 0, 1, 2],
    ].slice(0, lines);

    paylines.forEach((line) => {
      const symbols = line.map((row, col) => reels[col][row]);
      const first = symbols[0];
      const count = symbols.filter((s) => s === first).length;

      if (count >= 3) {
        line.forEach((row, col) => {
          if (symbols[col] === first && count >= 3) {
            positions.add(`${col}-${row}`);
          }
        });
      }

      const symObj = SYMBOLS.find((s) => s.emoji === first);
      if (count >= 3 && symObj) {
        totalWin += bet * symObj.multiplier * (count / 3);
      }

      if (count === 5 && first === "🌌") jackpot = true;
    });

    if (jackpot) totalWin += bet * 100;

    return { win: Math.round(totalWin), isJackpot: jackpot, positions };
  };

  const changeBet = (amount: number) => {
    if (spinning) return;
    const newBet = Math.max(50, Math.min(bet + amount, 5000));
    setBet(newBet);
  };

  const jackpotOpacity = jackpotAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.4, 0],
  });

  // Loading
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LinearGradient
          colors={["#0b0033", "#1a0052", "#240046", "#3c096c", "#10002b"]}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFD700" />
          <Text style={styles.loadingText}>Cargando CosmicSpin...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#0b0033", "#1a0052", "#240046", "#3c096c", "#10002b"]}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={styles.nebula} />
      <StarField />

      {/* 🔙 Botón Back */}
      <TouchableOpacity
        style={styles.backButton}
        activeOpacity={0.8}
        onPress={() => {
          if (spinning) {
            Alert.alert("⛔ Ruleta en curso", "No puedes salir mientras gira.");
            return;
          }
          navigation.goBack();
        }}
      >
        <Ionicons name="chevron-back" size={32} color="#FFD700" />
      </TouchableOpacity>

      {/* Jackpot Supernova */}
      {jackpot && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, { opacity: jackpotOpacity }]}
        >
          <LinearGradient
            colors={["#FFD700", "#FFA500", "#FF8C00", "transparent"]}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
      )}

      {/* 🔥 HEADER NUEVO BAJADO 30PX */}
      <View style={styles.header}>
        <StatBox
          icon="planet"
          label="GALACTIC COINS"
          value={`$${balance.toLocaleString()}`}
          color="#FFD700"
        />
        <StatBox
          icon="flame"
          label="BET"
          value={`$${bet}`}
          color="#FF6B00"
        />
        <StatBox
          icon="star"
          label="LINES"
          value={lines}
          color="#03A9F4"
        />
      </View>

      {/* Win Banner */}
      {showWin && (
        <Animated.View
          style={[
            styles.winBanner,
            {
              opacity: winAnim,
              transform: [
                {
                  scale: winAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.5, 1],
                  }),
                },
                {
                  translateY: winAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-50, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <LinearGradient
            colors={["#FFD700", "#FF9800", "#FFD700"]}
            style={styles.winGradient}
          >
            <Text style={styles.winTitle}>
              {jackpot ? "🌌 COSMIC JACKPOT 🌌" : "✨ YOU WIN! ✨"}
            </Text>
            <Text style={styles.winAmount}>
              +${winAmount.toLocaleString()}
            </Text>
          </LinearGradient>
        </Animated.View>
      )}

      {/* REELS */}
      <View style={styles.slotContainer}>
        <View style={styles.centerLine} />

        <View style={styles.reelsRow}>
          {reels.map((reel, i) => (
            <View key={i} style={styles.reelColumn}>
              {reel.map((symbol, j) => (
                <CosmicReel
                  key={`${i}-${j}`}
                  symbol={symbol}
                  spinning={spinning}
                  isWinning={winningPositions.has(`${i}-${j}`)}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      {/* CONTROLES */}
      <View style={styles.controls}>
        <View style={styles.betControls}>
          <TouchableOpacity
            onPress={() => changeBet(-50)}
            disabled={spinning || bet <= 50}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={
                spinning || bet <= 50 ? ["#666", "#444"] : ["#FF5252", "#D32F2F"]
              }
              style={styles.betButton}
            >
              <Ionicons name="remove-circle" size={32} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.betDisplay}>
            <LinearGradient
              colors={["#7209b7", "#560bad", "#3c096c"]}
              style={styles.betDisplayGradient}
            >
              <Text style={styles.betValue}>${bet}</Text>
              <Text style={styles.betSubtext}>por línea</Text>
            </LinearGradient>
          </View>

          <TouchableOpacity
            onPress={() => changeBet(50)}
            disabled={spinning || bet >= 5000}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={
                spinning || bet >= 5000 ? ["#666", "#444"] : ["#4CAF50", "#388E3C"]
              }
              style={styles.betButton}
            >
              <Ionicons name="add-circle" size={32} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.totalBetContainer}>
          <Text style={styles.totalBetLabel}>APUESTA TOTAL:</Text>
          <Text style={styles.totalBetValue}>
            ${(bet * lines).toLocaleString()}
          </Text>
        </View>

        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.spinButton}
            onPress={handleSpin}
            disabled={spinning || balance < bet * lines}
          >
            <LinearGradient
              colors={
                spinning || balance < bet * lines
                  ? ["#666", "#444", "#333"]
                  : ["#4CAF50", "#45A049", "#66BB6A", "#4CAF50"]
              }
              style={styles.spinGradient}
            >
              {!spinning && balance >= bet * lines && (
                <View style={styles.spinRing} />
              )}

              <Ionicons
                name={spinning ? "sync" : "rocket"}
                size={48}
                color="#fff"
              />

              <Text style={styles.spinText}>
                {spinning ? "SPINNING..." : "LAUNCH"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

// ⭐ ESTILOS COMPLETOS (incluye header bajado 30px)
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },

  backButton: {
    position: "absolute",
    top: 35,
    left: 20,
    width: 55,
    height: 55,
    borderRadius: 28,
    backgroundColor: "rgba(255,215,0,0.12)",
    borderWidth: 2,
    borderColor: "rgba(255,215,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },

  // 🔥 HEADER BAJADO 30PX
  header: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 100,    // ✔ bajado 30px
    paddingHorizontal: 10,
    gap: 8,
  },

  statBox: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
    elevation: 12,
  },

  statGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
  },

  statContent: { flex: 1 },

  statValue: {
    fontSize: 16,
    fontWeight: "900",
    color: "#fff",
  },

  statLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: "rgba(255,255,255,0.9)",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: "700",
    color: "#FFD700",
  },

  nebula: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.3,
  },

  star: {
    position: "absolute",
    backgroundColor: "#fff",
    borderRadius: 50,
  },

  winBanner: {
    position: "absolute",
    top: height * 0.25,
    alignSelf: "center",
    zIndex: 50,
  },

  winGradient: {
    paddingVertical: 20,
    paddingHorizontal: 60,
    borderRadius: 30,
  },

  winTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#fff",
    textAlign: "center",
  },

  winAmount: {
    fontSize: 40,
    fontWeight: "900",
    color: "#fff",
    textAlign: "center",
    marginTop: 8,
  },

  slotContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 20,
  },

  reelsRow: { flexDirection: "row", gap: 10 },

  reelColumn: { gap: 10 },

  reelCell: {
    width: 68,
    height: 68,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#7209b7",
  },

  cellGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#fff",
    opacity: 0.1,
  },

  symbolText: {
    fontSize: 42,
    color: "#fff",
  },

  winGlowBorder: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderColor: "#FFD700",
    borderRadius: 14,
  },

  centerLine: {
    position: "absolute",
    height: 4,
    backgroundColor: "#FFD700",
    opacity: 0.7,
    left: 0,
    right: 0,
  },

  controls: {
    paddingBottom: 30,
    paddingHorizontal: 20,
    gap: 16,
    alignItems: "center",
  },

  betControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },

  betButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },

  betDisplay: {
    borderRadius: 20,
    overflow: "hidden",
  },

  betDisplayGradient: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    alignItems: "center",
  },

  betValue: {
    fontSize: 28,
    color: "#fff",
    fontWeight: "900",
  },

  betSubtext: {
    fontSize: 10,
    color: "rgba(255,255,255,0.8)",
  },

  totalBetContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
  },

  totalBetLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
  },

  totalBetValue: {
    fontSize: 18,
    fontWeight: "900",
    color: "#FFD700",
  },

  spinButton: {
    borderRadius: 60,
    overflow: "hidden",
  },

  spinGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    paddingHorizontal: 50,
  },

  spinRing: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.3)",
    borderStyle: "dashed",
  },

  spinText: {
    fontSize: 26,
    fontWeight: "900",
    color: "#fff",
  },
});

