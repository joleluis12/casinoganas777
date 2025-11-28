import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";

// Supabase
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

// CARTAS
const RANKS = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
const SUITS = ["♠","♥","♦","♣"];
const BASE_BET = 10;

const RedDogUltra = ({navigation}) => {
  const { user } = useAuth();

  // -------------------------
  // ESTADOS PRINCIPALES
  // -------------------------
  const [credits, setCredits] = useState(0);
  const [currentBet, setCurrentBet] = useState(BASE_BET);

  const [roundActive, setRoundActive] = useState(false);
  const [canRaise, setCanRaise] = useState(false);

  const [firstCard, setFirstCard] = useState<string | null>(null);
  const [secondCard, setSecondCard] = useState<string | null>(null);
  const [thirdCard, setThirdCard] = useState<string | null>(null);

  const [spread, setSpread] = useState<number | null>(null);

  const [message, setMessage] = useState("Presiona REPARTIR para iniciar la ronda.");
  const fadeMsg = useRef(new Animated.Value(0)).current;

  // 🔒 Bloqueo de salida
  const [canLeave, setCanLeave] = useState(true);

  // AUTO PLAY
  const [autoPlay, setAutoPlay] = useState(false);
  const [roundsLeft, setRoundsLeft] = useState(0);

  // -------------------------
  // CARGAR BALANCE SUPABASE
  // -------------------------
  useEffect(() => {
    const loadBalance = async () => {
      if (!user?.id) return;
      const d = await getUserBalance(user.id);
      setCredits(Number(d.balance || 0));
    };

    loadBalance();
    const unsub = navigation.addListener("focus", loadBalance);
    return unsub;
  }, [user?.id, navigation]);

  // -------------------------
  // BLOQUEAR SALIR MIENTRAS JUEGA O AUTO PLAY
  // -------------------------
  useEffect(() => {
    const sub = navigation.addListener("beforeRemove", (e: any) => {
      // Solo dejar salir si puede salir Y no está en autoplay
      if (canLeave && !autoPlay) return;

      e.preventDefault();
      Alert.alert(
        "Juego activo",
        autoPlay
          ? "Detén el Auto Play antes de salir de la partida."
          : "Termina la ronda antes de salir.",
        [{ text: "OK", style: "cancel" }]
      );
    });
    return sub;
  }, [navigation, canLeave, autoPlay]);

  // -------------------------
  // UTILIDADES
  // -------------------------
  const getRandomCard = () => {
    const rank = RANKS[Math.floor(Math.random() * RANKS.length)];
    const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
    return `${rank}${suit}`;
  };

  const getCardValue = (card: string) =>
    RANKS.indexOf(card.replace(/[♠♥♦♣]/g, ""));

  const calcSpread = (a: string, b: string) =>
    Math.abs(getCardValue(a) - getCardValue(b)) - 1;

  const getMultiplier = (s: number) => {
    if (s <= 1) return 0;
    if (s === 2) return 5;
    if (s === 3) return 4;
    if (s === 4) return 2;
    return 1;
  };

  // -------------------------
  // INICIAR RONDA
  // -------------------------
  const startRound = () => {
    if (credits < currentBet) {
      Alert.alert("Sin créditos", "Recarga para jugar.");
      return;
    }

    // Siempre que hay ronda, no puede salir
    setCanLeave(false);

    const c1 = getRandomCard();
    const c2 = getRandomCard();

    setFirstCard(c1);
    setSecondCard(c2);
    setThirdCard(null);

    setRoundActive(true);
    setCanRaise(true);

    const v1 = getCardValue(c1);
    const v2 = getCardValue(c2);

    // PAR
    if (v1 === v2) {
      const c3 = getRandomCard();
      setThirdCard(c3);

      const v3 = getCardValue(c3);

      if (v3 === v1) {
        const win = currentBet * 11;
        const newBal = credits + win;
        setCredits(newBal);

        if (user?.id) {
          updateUserBalance(user.id, newBal, currentBet, win, {
            game: "RedDogUltra",
          });
        }

        setMessage("🔥 TRÍO perfecto!");
      } else {
        setMessage("Empate (Par)");
      }

      setSpread(null);
      setRoundActive(false);
      // Si no hay autoplay, ya puede salir
      setCanLeave(!autoPlay);
      return;
    }

    // CONSECUTIVAS
    if (Math.abs(v1 - v2) === 1) {
      setSpread(0);
      setMessage("Consecutivas — Empate.");
      setRoundActive(false);
      setCanLeave(!autoPlay);
      return;
    }

    const s = calcSpread(c1, c2);
    setSpread(s);
    setMessage(`Spread: ${s}`);
  };

  // -------------------------
  // RESOLVER RONDA
  // -------------------------
  const resolveRound = async (raise: boolean) => {
    if (!roundActive || spread === null) return;

    let bet = currentBet;

    if (raise) {
      if (credits < currentBet * 2) {
        Alert.alert("Créditos insuficientes");
        return;
      }
      bet = currentBet * 2;
    }

    const c3 = getRandomCard();
    setThirdCard(c3);

    const v1 = getCardValue(firstCard!);
    const v2 = getCardValue(secondCard!);
    const v3 = getCardValue(c3);

    const low = Math.min(v1, v2);
    const high = Math.max(v1, v2);

    const mult = getMultiplier(spread);

    if (v3 > low && v3 < high) {
      const win = bet * mult;
      const newBal = credits + win;
      setCredits(newBal);

      if (user?.id) {
        await updateUserBalance(user.id, newBal, bet, win, {
          game: "RedDogUltra",
        });
      }

      setMessage(`🎉 Ganaste +${win}`);
    } else {
      const newBal = credits - bet;
      setCredits(newBal);

      if (user?.id) {
        await updateUserBalance(user.id, newBal, bet, -bet, {
          game: "RedDogUltra",
        });
      }

      setMessage(`💀 Perdiste -${bet}`);
    }

    setRoundActive(false);
    setCanRaise(false);
    // Si sigue en autoplay, NO puede salir
    setCanLeave(!autoPlay);
  };

  // -------------------------
  // AUMENTAR / BAJAR APUESTA
  // -------------------------
  const increaseBet = () => setCurrentBet((b) => b + 10);
  const decreaseBet = () => setCurrentBet((b) => Math.max(10, b - 10));

  // -------------------------
  // AUTO PLAY
  // -------------------------
  const startAutoPlay = () => {
    if (credits < currentBet) {
      Alert.alert("Sin créditos");
      return;
    }
    setAutoPlay(true);
    setRoundsLeft(20);
    setMessage("Auto-Play iniciado (20 rondas)");
    setCanLeave(false); // mientras haya AutoPlay, no puede salir
  };

  const stopAutoPlay = () => {
    setAutoPlay(false);
    setMessage("Auto-Play detenido");
    // Si no hay ronda activa, ya puede salir
    if (!roundActive) setCanLeave(true);
  };

  useEffect(() => {
    if (!autoPlay) return;

    if (roundsLeft <= 0) {
      setAutoPlay(false);
      setMessage("Auto-Play finalizado");
      setCanLeave(true); // ya terminó, puede salir
      return;
    }

    if (credits < currentBet) {
      setAutoPlay(false);
      setMessage("Auto-Play detenido (sin créditos)");
      setCanLeave(true);
      return;
    }

    const timer = setTimeout(() => {
      startRound();

      setTimeout(() => {
        resolveRound(false);
        setRoundsLeft((r) => r - 1);
      }, 450);
    }, 650);

    return () => clearTimeout(timer);
  }, [autoPlay, roundsLeft, credits, currentBet, spread]);

  // -------------------------
  // UI CARTA
  // -------------------------
  const CardPremium = ({ value }: { value: string | null }) => (
    <View style={styles.cardGlow}>
      <View style={styles.card}>
        <Text style={styles.cardText}>{value ?? "?"}</Text>
      </View>
    </View>
  );

  // -------------------------
  // UI
  // -------------------------
  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>RED DOG ULTRA</Text>
          <Text style={styles.subtitle}>Casino NG • Premium Edition</Text>
        </View>

        <LinearGradient colors={["#ffd700", "#ffea00"]} style={styles.creditBox}>
          <View style={styles.creditInner}>
            <Ionicons name="cash" size={18} color="#000" />
            <Text style={styles.creditValue}>{credits}</Text>
          </View>
        </LinearGradient>
      </View>

      {/* APUESTA */}
      <View style={styles.betRow}>
        <TouchableOpacity style={styles.betBtn} onPress={decreaseBet}>
          <Text style={styles.betBtnTxt}>–10</Text>
        </TouchableOpacity>

        <View style={styles.betDisplay}>
          <Text style={styles.betDisplayTxt}>Apuesta: {currentBet}</Text>
        </View>

        <TouchableOpacity style={styles.betBtn} onPress={increaseBet}>
          <Text style={styles.betBtnTxt}>+10</Text>
        </TouchableOpacity>
      </View>

      {/* CARTAS */}
      <View style={styles.cardsContainer}>
        <View style={styles.cardColumn}>
          <Text style={styles.cardLabel}>Carta 1</Text>
          <CardPremium value={firstCard} />
        </View>

        <Text style={styles.vsText}>VS</Text>

        <View style={styles.cardColumn}>
          <Text style={styles.cardLabel}>Carta 2</Text>
          <CardPremium value={secondCard} />
        </View>
      </View>

      {/* TERCERA CARTA */}
      <View style={styles.thirdCardArea}>
        <Text style={styles.cardLabel}>Tercera Carta</Text>
        <CardPremium value={thirdCard} />
      </View>

      {/* SPREAD */}
      {spread !== null && (
        <Text style={styles.centerSpread}>Spread: {spread}</Text>
      )}

      {/* MENSAJE */}
      <View style={styles.messageBox}>
        <Text style={styles.messageText}>{message}</Text>
      </View>

      {/* BOTONES */}
      <View style={styles.buttonsWrapper}>
        {/* JUGAR NORMAL */}
        {!roundActive && !autoPlay && (
          <TouchableOpacity style={styles.mainButton} onPress={startRound}>
            <LinearGradient
              colors={["#ff416c", "#ff4b2b"]}
              style={styles.mainButtonGradient}
            >
              <Ionicons name="play" size={22} color="#fff" />
              <Text style={styles.mainButtonText}>Repartir</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* SEGIR / SUBIR */}
        {roundActive && canRaise && (
          <View style={styles.raiseRow}>
            <TouchableOpacity
              style={styles.raiseButton}
              onPress={() => resolveRound(false)}
            >
              <LinearGradient
                colors={["#43a047", "#66bb6a"]}
                style={styles.raiseButtonGradient}
              >
                <Text style={styles.raiseButtonText}>Seguir</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.raiseButton}
              onPress={() => resolveRound(true)}
            >
              <LinearGradient
                colors={["#ff9800", "#ff5722"]}
                style={styles.raiseButtonGradient}
              >
                <Text style={styles.raiseButtonText}>Subir</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* AUTO PLAY */}
        {!autoPlay && !roundActive && (
          <TouchableOpacity style={styles.autoButton} onPress={startAutoPlay}>
            <LinearGradient
              colors={["#4a148c", "#7b1fa2"]}
              style={styles.autoButtonGradient}
            >
              <Ionicons name="flash" size={18} color="#fff" />
              <Text style={styles.autoButtonText}>AUTO PLAY x20</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* STOP AUTO PLAY */}
        {autoPlay && (
          <TouchableOpacity style={styles.autoButton} onPress={stopAutoPlay}>
            <LinearGradient
              colors={["#b71c1c", "#e53935"]}
              style={styles.autoButtonGradient}
            >
              <Ionicons name="close" size={20} color="#fff" />
              <Text style={styles.autoButtonText}>DETENER AUTO PLAY</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Créditos sin valor monetario real</Text>
      </View>
    </View>
  );
};

// STYLES (tu estilo)
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080014",
    padding: 20,
    paddingTop: 50,
  },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },

  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "#ffd700",
  },

  subtitle: {
    fontSize: 12,
    color: "#ffbfa0",
  },

  creditBox: {
    borderRadius: 12,
    overflow: "hidden",
  },

  creditInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
  },

  creditValue: {
    fontSize: 18,
    fontWeight: "900",
    color: "#000",
  },

  // APUESTA
  betRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    marginBottom: 20,
  },

  betBtn: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },

  betBtnTxt: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 16,
  },

  betDisplay: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  betDisplayTxt: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },

  cardsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 20,
  },

  cardColumn: {
    flex: 1,
    alignItems: "center",
  },

  cardLabel: {
    color: "#fff",
    marginBottom: 6,
    fontWeight: "700",
  },

  cardGlow: {
    padding: 4,
    borderRadius: 18,
  },

  card: {
    width: 100,
    height: 140,
    borderRadius: 14,
    backgroundColor: "#fafafa",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },

  cardText: {
    fontSize: 38,
    fontWeight: "900",
  },

  vsText: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "900",
    alignSelf: "center",
  },

  thirdCardArea: {
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },

  centerSpread: {
    textAlign: "center",
    color: "#fff",
    fontSize: 22,
    fontWeight: "900",
  },

  messageBox: {
    backgroundColor: "rgba(0,0,0,0.45)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },

  messageText: {
    fontSize: 14,
    color: "#fff",
    textAlign: "center",
  },

  buttonsWrapper: {
    width: "100%",
  },

  mainButton: {
    borderRadius: 26,
    overflow: "hidden",
    marginBottom: 10,
  },

  mainButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
  },

  mainButtonText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#fff",
  },

  raiseRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },

  raiseButton: {
    flex: 1,
    borderRadius: 24,
    overflow: "hidden",
  },

  raiseButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
  },

  raiseButtonText: {
    color: "#fff",
    fontWeight: "900",
  },

  autoButton: {
    borderRadius: 26,
    overflow: "hidden",
    marginBottom: 10,
  },

  autoButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },

  autoButtonText: {
    color: "#fff",
    fontWeight: "900",
  },

  footer: {
    marginTop: 16,
    alignItems: "center",
  },

  footerText: {
    color: "#ccc",
    fontSize: 11,
  },
});

export default RedDogUltra;
