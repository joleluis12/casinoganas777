import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  ScrollView,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

// ======= SUPABASE =======
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

// -------------------------------
// CONFIG PRINCIPAL CASINO CLÁSICO
// -------------------------------
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];

const BASE_BET = 10;

// -----------------------------------
// FORMATO CARTAS
// -----------------------------------
const getCardColor = (card) => {
  if (!card) return "#222";
  if (card.includes("♥") || card.includes("♦")) return "#d40000";
  return "#111";
};

const formatRank = (card) =>
  card?.replace(/[♠♥♦♣]/, "") ?? "?";

const formatSuit = (card) =>
  card?.match(/[♠♥♦♣]/)?.[0] ?? "?";

const getRandomCard = () => {
  const rank = RANKS[Math.floor(Math.random() * RANKS.length)];
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return `${rank}${suit}`;
};

const getCardValue = (card) => {
  const r = formatRank(card);
  return RANKS.indexOf(r);
};
// --------------------------------------
// REINICIAR RONDA
// --------------------------------------
const resetRound = () => {
  setPlayerCard(null);
  setDealerCard(null);
  setIsWar(false);
  setWarBet(0);
  setMessage("Presiona JUGAR para iniciar.");
  fadeMsg.fadeIn();
};

// -------------------------------------
// ANIMACIONES
// -------------------------------------
const useFlip = () => {
  const anim = useRef(new Animated.Value(0)).current;
  const flip = () => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 450,
      useNativeDriver: true,
    }).start();
  };
  return { anim, flip };
};

const useShake = () => {
  const anim = useRef(new Animated.Value(0)).current;
  const trigger = () => {
    anim.setValue(0);
    Animated.sequence([
      Animated.timing(anim, { toValue: 8, duration: 40, useNativeDriver: true }),
      Animated.timing(anim, { toValue: -8, duration: 40, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  };
  return { anim, trigger };
};

const useGlow = () => {
  const anim = useRef(new Animated.Value(0)).current;
  const glow = () => {
    anim.setValue(0);
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: false }),
      Animated.timing(anim, { toValue: 0, duration: 600, useNativeDriver: false }),
    ]).start();
  };
  return { anim, glow };
};

const useZoom = () => {
  const anim = useRef(new Animated.Value(1)).current;
  const zoom = () => {
    anim.setValue(1);
    Animated.sequence([
      Animated.timing(anim,{toValue:1.25,duration:120,useNativeDriver:true}),
      Animated.timing(anim,{toValue:1,duration:120,useNativeDriver:true}),
    ]).start();
  };
  return { anim, zoom };
};

const useFade = () => {
  const anim = useRef(new Animated.Value(0)).current;
  const fadeIn = () => {
    anim.setValue(0);
    Animated.timing(anim,{
      toValue:1,
      duration:350,
      useNativeDriver:true
    }).start();
  };
  return { anim, fadeIn };
};

// --------------------------------------
// COMPONENTE PRINCIPAL
// --------------------------------------
export default function CasinoWarUltra({ navigation }) {
  const { user } = useAuth();

  // Créditos (Supabase)
  const [credits, setCredits] = useState(0);

  // Bloqueo para no salir
  const [playing, setPlaying] = useState(false);

  // Cartas
  const [playerCard, setPlayerCard] = useState(null);
  const [dealerCard, setDealerCard] = useState(null);

  // War Mode
  const [isWar, setIsWar] = useState(false);
  const [warBet, setWarBet] = useState(0);

  // Multiplicador (solo avanza de 10 en 10)
  const [multiplier, setMultiplier] = useState(1);

  // Mensajes
  const [message, setMessage] = useState("Presiona JUGAR para iniciar.");
  const fadeMsg = useFade();

  // Animaciones
  const flipP = useFlip();
  const flipD = useFlip();
  const shake = useShake();
  const glow = useGlow();
  const zoom = useZoom();

  // ========================
  // Cargar créditos Supabase
  // ========================
  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      const d = await getUserBalance(user.id);
      setCredits(Number(d.balance || 0));
    };
    load();

    const unsub = navigation.addListener("focus", load);
    return unsub;
  }, [user?.id, navigation]);

  // ========================
  // Bloquear salida si jugando
  // ========================
  useEffect(() => {
    const before = navigation.addListener("beforeRemove", (e) => {
      if (!playing) return;
      e.preventDefault();
      Alert.alert(
        "Juego en curso",
        "Termina la ronda antes de salir.",
        [{ text: "OK", style: "cancel" }]
      );
    });
    return before;
  }, [navigation, playing]);

  // ========================
  // Cambiar multiplo en pasos de 10
  // ========================
  const addBet = () => setMultiplier((m) => m + 1);
  const reduceBet = () => setMultiplier((m) => Math.max(1, m - 1));

  // ========================
  // Jugar ronda
  // ========================
  const playRound = async () => {
    const bet = BASE_BET * multiplier;

    if (credits < bet) {
      setMessage("No tienes créditos suficientes.");
      fadeMsg.fadeIn();
      return;
    }

    setPlaying(true);
    setCredits((c) => c - bet);

    const p = getRandomCard();
    const d = getRandomCard();

    setPlayerCard(p as any);
    setDealerCard(d as any);

    flipP.flip();
    flipD.flip();

    const pV = getCardValue(p);
    const dV = getCardValue(d);

    if (pV > dV) {
      const win = bet * 2;
      setCredits((c) => c + win);
      glow.glow();
      zoom.zoom();
      setMessage(`🏆 Ganaste +${win}`);
    } else if (pV < dV) {
      setMessage(`💀 Perdiste -${bet}`);
      shake.trigger();
    } else {
      setIsWar(true);
      setWarBet(bet);
      setMessage("🔥 EMPATE • ¿Ir a GUERRA?");
    }

    fadeMsg.fadeIn();
    await updateUserBalance(user.id, credits, bet, 0, { game: "CasinoWar" });

    setPlaying(false);
  };

  // ========================
  // Rendirse
  // ========================
  const surrender = async () => {
    const loss = Math.floor(warBet / 2);
    setCredits((c) => c - loss);
    setMessage(`Te rendiste (-${loss})`);
    fadeMsg.fadeIn();
    setIsWar(false);
    await updateUserBalance(user.id, credits, 0, -loss);
  };

  // ========================
  // Guerra
  // ========================
  const goToWar = async () => {
    const total = warBet * 2;

    if (credits < total) {
      setMessage("No tienes créditos suficientes.");
      fadeMsg.fadeIn();
      return;
    }

    setPlaying(true);
    setCredits((c) => c - total);

    const p = getRandomCard();
    const d = getRandomCard();

    setPlayerCard(p);
    setDealerCard(d);

    flipP.flip();
    flipD.flip();

    const pv = getCardValue(p);
    const dv = getCardValue(d);

    if (pv > dv) {
      const win = total * 2;
      setCredits((c) => c + win);
      glow.glow();
      zoom.zoom();
      setMessage(`🔥 ¡GANASTE LA GUERRA! +${win}`);
    } else if (pv < dv) {
      shake.trigger();
      setMessage(`Perdiste la guerra (-${total})`);
    } else {
      setMessage("Empate, no pierdes nada.");
    }

    fadeMsg.fadeIn();
    setIsWar(false);
    await updateUserBalance(user.id, credits, total, 0);

    setPlaying(false);
  };

  // ========================
  // Render carta
  // ========================
  const renderCard = (card, type) => {
    const rank = card ? formatRank(card) : "?";
    const suit = card ? formatSuit(card) : "?";
    const color = getCardColor(card);

    return (
      <Animated.View style={{ transform: [{ scale: zoom.anim }] }}>
        <LinearGradient
          colors={type === "player" ? ["#ffe082", "#ffca28"] : ["#ef9a9a", "#d32f2f"]}
          style={styles.cardGlow}
        >
          <View style={[styles.card, { borderColor: color }]}>
            <View style={styles.cardCornerTop}>
              <Text style={[styles.cardRank, { color }]}>{rank}</Text>
              <Text style={[styles.cardSuitSmall, { color }]}>{suit}</Text>
            </View>

            <Ionicons
              name="diamond"
              size={44}
              color={color === "#111" ? "#111" : "#d00000"}
              style={{ opacity: 0.28 }}
            />

            <View style={styles.cardCornerBottom}>
              <Text style={[styles.cardRank, { color }]}>{rank}</Text>
              <Text style={[styles.cardSuitSmall, { color }]}>{suit}</Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>
    );
  };

  // ========================
  // Render principal
  // ========================
  return (
    <View style={styles.container}>
      <LinearGradient colors={["#200000", "#4a0000", "#200000"]} style={styles.background}>
        <ScrollView showsVerticalScrollIndicator={false}>

          {/* HEADER */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Casino War Royale</Text>
              <Text style={styles.subtitle}>Carta más alta gana • Casino Clásico</Text>
            </View>

            <View style={styles.creditBadge}>
              <LinearGradient
                colors={["#ffd600", "#ff8f00"]}
                style={styles.creditCircle}
              >
                <Ionicons name="cash" size={20} color="#000" />
              </LinearGradient>
              <Text style={styles.creditLabel}>Créditos</Text>
              <Text style={styles.creditValue}>{credits}</Text>
            </View>
          </View>

          {/* MESA — CARTAS CENTRADAS */}
          <LinearGradient colors={["#004d40", "#002f23"]} style={styles.table}>
            <View style={styles.centerRow}>
              
              <View style={styles.centerCardBox}>
                <Text style={styles.cardLabel}>Tú</Text>
                {renderCard(playerCard, "player")}
              </View>

              <View style={styles.centerVS}>
                <Text style={styles.vsText}>VS</Text>
              </View>

              <View style={styles.centerCardBox}>
                <Text style={styles.cardLabel}>Dealer</Text>
                {renderCard(dealerCard, "dealer")}
              </View>

            </View>
          </LinearGradient>

          {/* MENSAJE */}
          <Animated.View style={[styles.messageBox, { opacity: fadeMsg.anim }]}>
            <Text style={styles.messageText}>{message}</Text>
          </Animated.View>

          {/* BOTONES */}
          <View style={styles.buttonArea}>

            {/* NUEVA SECCIÓN DE +10 Y -10 */}
            <View style={styles.betRow}>
              <TouchableOpacity onPress={reduceBet} style={styles.betBtn}>
                <Text style={styles.betBtnTxt}>–10</Text>
              </TouchableOpacity>

              <View style={styles.betDisplay}>
                <Text style={styles.betDisplayTxt}>
                  Apuesta: {BASE_BET * multiplier}
                </Text>
              </View>

              <TouchableOpacity onPress={addBet} style={styles.betBtn}>
                <Text style={styles.betBtnTxt}>+10</Text>
              </TouchableOpacity>
            </View>

            {/* BOTONES ORIGINALES */}
            {!isWar && (
              <>
                <TouchableOpacity style={styles.mainButton} onPress={playRound}>
                  <LinearGradient
                    colors={["#ff6d00", "#ff3d00"]}
                    style={styles.mainButtonGradient}
                  >
                    <Ionicons name="play" size={20} color="#fff" />
                    <Text style={styles.mainButtonText}>
                      JUGAR • {BASE_BET * multiplier} CR
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}

            {isWar && (
              <>
                <TouchableOpacity style={styles.secondaryButton} onPress={surrender}>
                  <Ionicons name="flag-outline" size={18} color="#fff" />
                  <Text style={styles.secondaryButtonText}>Rendirse</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.mainButton} onPress={goToWar}>
                  <LinearGradient
                    colors={["#00c6ff", "#0072ff"]}
                    style={styles.mainButtonGradient}
                  >
                    <Ionicons name="flame" size={20} color="#fff" />
                    <Text style={styles.mainButtonText}>Ir a GUERRA</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity style={styles.resetButton} onPress={resetRound}>
              <Ionicons name="refresh" size={14} color="#bbb" />
              <Text style={styles.resetButtonText}>Reiniciar</Text>
            </TouchableOpacity>

          </View>

        </ScrollView>
      </LinearGradient>
    </View>
  );
}

// ---------------------------------------------------------
// ESTILOS COMPLETOS (NO TOQUÉ NADA DE TU ESTILO ORIGINAL)
// ---------------------------------------------------------
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#200000" },

  background: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 50,
    paddingBottom: 20,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 4,
  },

  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "#ffd700",
    textShadowColor: "#000",
    textShadowRadius: 7,
  },

  subtitle: {
    fontSize: 12,
    color: "#e0e0e0",
    marginTop: 2,
  },

  creditBadge: { alignItems: "center" },

  creditCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },

  creditLabel: {
    fontSize: 11,
    color: "#cfd8dc",
    textAlign: "center",
  },

  creditValue: {
    fontSize: 18,
    fontWeight: "900",
    color: "#ffd600",
    textAlign: "center",
  },

  table: {
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.1)",
    marginBottom: 16,
    elevation: 4,
  },

  // ---------------------------
  // CARTAS CENTRADAS
  // ---------------------------
  centerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 36,
    paddingVertical: 10,
  },

  centerCardBox: {
    alignItems: "center",
    justifyContent: "center",
  },

  centerVS: {
    width: 50,
    alignItems: "center",
    justifyContent: "center",
  },

  vsText: {
    fontSize: 32,
    fontWeight: "900",
    color: "#ff3d00",
    textShadowColor: "#fff",
    textShadowRadius: 8,
  },

  cardLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 4,
  },

  cardGlow: { padding: 4, borderRadius: 16 },

  card: {
    width: 95,
    height: 135,
    borderRadius: 12,
    backgroundColor: "#fff",
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },

  cardCornerTop: {
    position: "absolute",
    top: 4,
    left: 4,
  },

  cardCornerBottom: {
    position: "absolute",
    bottom: 4,
    right: 4,
  },

  cardRank: { fontSize: 15, fontWeight: "900" },
  cardSuitSmall: { fontSize: 12 },

  messageBox: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 12,
  },

  messageText: {
    fontSize: 13,
    color: "#eceff1",
    textAlign: "center",
  },

  buttonArea: {
    width: "100%",
    alignItems: "center",
    gap: 10,
  },

  mainButton: {
    width: "100%",
    borderRadius: 24,
    overflow: "hidden",
  },

  mainButtonGradient: {
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  mainButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  secondaryButton: {
    width: "100%",
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    backgroundColor: "rgba(0,0,0,0.5)",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },

  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },

  resetButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },

  resetButtonText: {
    fontSize: 12,
    color: "#b0bec5",
    marginLeft: 4,
    textDecorationLine: "underline",
  },

  // NUEVOS BOTONES DE APUESTA
  betRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    marginBottom: 6,
    marginTop: 4,
  },

  betBtn: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },

  betBtnTxt: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 15,
  },

  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  betDisplayTxt: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 14,
  },
});
