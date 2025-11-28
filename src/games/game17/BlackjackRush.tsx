import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Animated,
  BackHandler,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const BlackjackRush = () => {
  const { user } = useAuth();

  const [playerCards, setPlayerCards] = useState<number[]>([]);
  const [dealerCards, setDealerCards] = useState<number[]>([]);
  const [balance, setBalance] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [bet, setBet] = useState(100); // ⭐ APUESTA DINÁMICA

  const fadeAnim = new Animated.Value(0);

  useEffect(() => {
    const backAction = () => {
      if (playing) {
        Alert.alert("⛔", "No puedes salir mientras estás jugando.");
        return true;
      }
      return false;
    };
    const h = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => h.remove();
  }, [playing]);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const d = await getUserBalance(user.id);
      setBalance(Number(d.balance || 0));
    };
    load();
  }, [user]);

  const drawCard = () => Math.floor(Math.random() * 10) + 1;
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  const ICON = { heart: "❤️", spade: "♠️" };

  const getLayout = (value: number, suit: "heart" | "spade") => {
    const s = ICON[suit];

    if (value === 10) {
      return [
        [s, s, s],
        [s, s],
        [s, s, s],
        [s, s],
      ];
    }

    const map: any = {
      1: [[s]],
      2: [[s], [s]],
      3: [[s], [s], [s]],
      4: [
        [s, s],
        [s, s],
      ],
      5: [
        [s, s],
        [s],
        [s, s],
      ],
      6: [
        [s, s],
        [s, s],
        [s, s],
      ],
      7: [
        [s, s],
        [s, s],
        [s, s],
        [s],
      ],
      8: [
        [s, s],
        [s, s],
        [s, s],
        [s, s],
      ],
      9: [
        [s, s, s],
        [s, s, s],
        [s, s, s],
      ],
    };

    return map[value];
  };

  const Card = ({ value, suit }: any) => {
    const layout = getLayout(value, suit);

    return (
      <View style={styles.card}>
        <Text style={[styles.corner, { top: 8, left: 8 }]}>{value}</Text>

        <View style={styles.center}>
          {layout.map((row: any, i: number) => (
            <View key={i} style={styles.row}>
              {row.map((icon: string, j: number) => (
                <Text key={j} style={styles.icon}>
                  {icon}
                </Text>
              ))}
            </View>
          ))}
        </View>

        <Text
          style={[
            styles.corner,
            { bottom: 8, right: 8, transform: [{ rotate: "180deg" }] },
          ]}
        >
          {value}
        </Text>
      </View>
    );
  };

  const startGame = async () => {
    if (!user || playing) return;

    const d = await getUserBalance(user.id);
    const current = Number(d.balance || 0);

    if (current < bet) {
      Alert.alert("Saldo insuficiente", "Recarga créditos.");
      return;
    }

    setPlaying(true);
    setResult(null);

    const p = [drawCard(), drawCard()];
    const dC = [drawCard(), drawCard()];

    setPlayerCards(p);
    setDealerCards(dC);
    setBalance(current - bet);
  };

  const hit = () => {
    const newCards = [...playerCards, drawCard()];
    setPlayerCards(newCards);

    if (sum(newCards) > 21) {
      setResult("💥 Te pasaste de 21, pierdes.");
      setLastWin(0);
      setPlaying(false);
    }
  };

  const stand = async () => {
    if (!user) return;

    let player = sum(playerCards);
    let dealer = sum(dealerCards);

    while (dealer < 17) dealer += drawCard();

    let win = 0;
    let msg = "";

    if (player > 21) {
      msg = "💥 Te pasaste de 21.";
    } else if (dealer > 21 || player > dealer) {
      win = bet * 2;
      msg = `🎉 ¡Ganaste $${win}!`;
    } else if (player === dealer) {
      win = bet;
      msg = "🤝 Empate. Recuperas tu apuesta.";
    } else {
      msg = "😢 El dealer gana.";
    }

    const newBalance = balance + win;
    await updateUserBalance(user.id, newBalance, bet, win);

    setBalance(newBalance);
    setLastWin(win);
    setResult(msg);
    setPlaying(false);
  };

  return (
    <LinearGradient
      colors={["#075e0a", "#0c7d14", "#075e0a"]}
      style={styles.container}
    >
      <View style={styles.tableBorder} />

      {/* 💰 CARTERA */}
      <View style={styles.wallet}>
        <Ionicons name="wallet" size={22} color="#FFD700" />
        <Text style={styles.walletText}>${balance.toLocaleString()}</Text>
      </View>

      <Text style={styles.title}>Blackjack Rush</Text>

      {/* DEALER */}
      <View style={styles.section}>
        <Text style={styles.label}>Dealer</Text>
        <View style={styles.cardsRow}>
          {dealerCards.map((c, i) => (
            <Card key={i} value={c} suit="spade" />
          ))}
        </View>
      </View>

      {/* PLAYER */}
      <View style={styles.section}>
        <Text style={styles.label}>Jugador</Text>
        <View style={styles.cardsRow}>
          {playerCards.map((c, i) => (
            <Card key={i} value={c} suit="heart" />
          ))}
        </View>
      </View>

      {/* ⭐ BOTÓN JUGAR */}
      {!playing ? (
        <>
          <TouchableOpacity style={styles.playBtn} onPress={startGame}>
            <Ionicons name="play" size={22} color="#000" />
            <Text style={styles.playTxt}>Jugar</Text>
          </TouchableOpacity>

          {/* ⭐ BOTONES DE APUESTA (DEBAJO DE JUGAR) */}
          <View style={styles.betRow}>
            <TouchableOpacity
              style={styles.betBtn}
              onPress={() => setBet(Math.max(10, bet - 10))}
            >
              <Text style={styles.betBtnTxt}>–</Text>
            </TouchableOpacity>

            <View style={styles.betDisplay}>
              <Text style={styles.betDisplayTxt}>${bet}</Text>
            </View>

            <TouchableOpacity
              style={styles.betBtn}
              onPress={() => setBet(bet + 10)}
            >
              <Text style={styles.betBtnTxt}>+</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: "#FFD700" }]}
            onPress={hit}
          >
            <Text style={styles.actionText}>Pedir</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: "#4CAF50" }]}
            onPress={stand}
          >
            <Text style={styles.actionText}>Plantarse</Text>
          </TouchableOpacity>
        </View>
      )}

      {result && (
        <View style={styles.resultBox}>
          <Text style={styles.resultText}>{result}</Text>
        </View>
      )}

      <Text style={styles.lastWin}>
        Último premio:{" "}
        <Text style={{ color: lastWin > 0 ? "#00E676" : "#FF5252" }}>
          ${lastWin}
        </Text>
      </Text>
    </LinearGradient>
  );
};

export default BlackjackRush;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    paddingTop: 100,
  },

  tableBorder: {
    position: "absolute",
    top: 20,
    bottom: 20,
    left: 20,
    right: 20,
    borderWidth: 4,
    borderColor: "#FFD700",
    borderRadius: 20,
  },

  wallet: {
    position: "absolute",
    top: 40,
    right: 30,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#FFD700",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  walletText: {
    color: "#FFD700",
    fontWeight: "900",
    fontSize: 16,
  },

  title: {
    fontSize: 28,
    color: "#FFD700",
    fontWeight: "800",
    marginBottom: 20,
  },

  betRow: {
    flexDirection: "row",
    gap: 20,
    alignItems: "center",
    marginTop: 15,
  },
  betBtn: {
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#B8860B",
  },
  betBtnTxt: {
    fontSize: 24,
    fontWeight: "900",
    color: "#000",
  },
  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 8,
    paddingHorizontal: 30,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  betDisplayTxt: {
    fontSize: 22,
    fontWeight: "900",
    color: "#FFD700",
  },

  section: { alignItems: "center", marginVertical: 10 },
  label: { color: "#fff", fontSize: 18, marginBottom: 6 },

  cardsRow: {
    flexDirection: "row",
    gap: 14,
  },

  card: {
    width: 100,
    height: 165,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#ccc",
    padding: 6,
    justifyContent: "center",
  },
  corner: {
    position: "absolute",
    fontSize: 22,
    fontWeight: "800",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  row: {
    flexDirection: "row",
    gap: 6,
  },
  icon: {
    fontSize: 20,
  },

  playBtn: {
    flexDirection: "row",
    backgroundColor: "#FFD700",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 26,
    gap: 8,
    marginTop: 20,
  },
  playTxt: { fontSize: 18, fontWeight: "800", color: "#000" },

  actionRow: { flexDirection: "row", gap: 18, marginTop: 20 },
  actionBtn: {
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 20,
  },
  actionText: {
    color: "#000",
    fontSize: 16,
    fontWeight: "800",
  },

  resultBox: {
    marginTop: 25,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderWidth: 2,
    borderColor: "#FFD700",
    padding: 14,
    borderRadius: 12,
    width: "75%",
  },
  resultText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
  },

  lastWin: {
    marginTop: 18,
    fontSize: 18,
    color: "#fff",
    fontWeight: "700",
  },
});
