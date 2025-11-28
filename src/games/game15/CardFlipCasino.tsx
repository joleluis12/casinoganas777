import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  Image,
  BackHandler,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";

const CardFlipCasino = () => {
  const { user } = useAuth();

  const [flipped, setFlipped] = useState(false);
  const [card, setCard] = useState<"heart" | "spade" | null>(null);
  const [playerChoice, setPlayerChoice] = useState<"heart" | "spade" | null>(
    null
  );
  const [result, setResult] = useState<string | null>(null);
  const [credits, setCredits] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [playing, setPlaying] = useState(false);

  const [bet, setBet] = useState(50); // ⭐ NUEVO CONTROL DE APUESTA

  const flipAnim = useRef(new Animated.Value(0)).current;

  // Cargar saldo inicial
  const loadBalance = async () => {
    if (!user) return;
    const data = await getUserBalance(user.id);
    setCredits(Number(data.balance || 0));
  };

  useEffect(() => {
    loadBalance();
  }, []);

  // Bloquear salida mientras juega
  useEffect(() => {
    const backAction = () => {
      if (playing) {
        Alert.alert("Espera a que termine el giro de la carta.");
        return true;
      }
      return false;
    };

    const handler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction
    );
    return () => handler.remove();
  }, [playing]);

  // Girar carta
  const flipCard = async () => {
    if (!user) return;

    if (!playerChoice) {
      Alert.alert(
        "Selecciona una carta",
        "Debes elegir roja o negra antes de girar."
      );
      return;
    }

    if (playing) return;

    if (credits < bet) {
      Alert.alert("Saldo insuficiente", "Recarga tus créditos.");
      return;
    }

    setPlaying(true);
    setResult(null);
    setFlipped(false);
    setLastWin(0);

    flipAnim.setValue(0);

    Animated.sequence([
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(flipAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start(async () => {
      const dealerCard = Math.random() < 0.5 ? "heart" : "spade";
      setCard(dealerCard);
      setFlipped(true);

      const isWin = dealerCard === playerChoice;
      const reward = isWin ? bet * 2.4 : 0;

      const newBalance = credits - bet + reward;

      setCredits(newBalance);
      setLastWin(reward);

      await updateUserBalance(user.id, newBalance, bet, reward);

      setResult(
        isWin
          ? `❤️ ¡Carta ganadora! +$${reward}`
          : "♠️ Carta perdedora, suerte la próxima."
      );

      setPlaying(false);
    });
  };

  // Animación flip
  const rotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <View style={styles.tableBackground}>
      <View style={styles.tableInner} />

      {/* 💰 CARTERA */}
      <View style={styles.walletBox}>
        <Ionicons name="wallet" size={24} color="#FFD700" />
        <Text style={styles.walletText}>${credits.toLocaleString()}</Text>
      </View>

      <Text style={styles.title}>Card Flip Casino</Text>

      {/* CARTA */}
      <Animated.View
        style={[styles.cardContainer, { transform: [{ rotateY: rotation }] }]}
      >
        {flipped ? (
          <Image
            source={
              card === "heart"
                ? require("../../../assets/card_heart.png")
                : require("../../../assets/card_spade.png")
            }
            style={styles.cardImage}
          />
        ) : (
          <Image
            source={require("../../../assets/card_back.png")}
            style={styles.cardImage}
          />
        )}
      </Animated.View>

      {/* ELECCIÓN */}
      <View style={styles.choiceRow}>
        <TouchableOpacity
          disabled={playing}
          onPress={() => setPlayerChoice("heart")}
          style={[
            styles.choiceButton,
            playerChoice === "heart" && styles.selected,
          ]}
        >
          <Text style={[styles.choiceText, { color: "#ff4d4d" }]}>❤️ Rojo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={playing}
          onPress={() => setPlayerChoice("spade")}
          style={[
            styles.choiceButton,
            playerChoice === "spade" && styles.selected,
          ]}
        >
          <Text style={[styles.choiceText, { color: "#d9d9d9" }]}>♠️ Negro</Text>
        </TouchableOpacity>
      </View>

      {/* ⭐ CONTROLES DE APUESTA */}
      <View style={styles.betRow}>
        <TouchableOpacity
          style={styles.betBtn}
          disabled={playing}
          onPress={() => setBet(Math.max(10, bet - 10))}
        >
          <Text style={styles.betBtnTxt}>–</Text>
        </TouchableOpacity>

        <View style={styles.betDisplay}>
          <Text style={styles.betDisplayTxt}>${bet}</Text>
        </View>

        <TouchableOpacity
          style={styles.betBtn}
          disabled={playing}
          onPress={() => setBet(bet + 10)}
        >
          <Text style={styles.betBtnTxt}>+</Text>
        </TouchableOpacity>
      </View>

      {/* BOTÓN PRINCIPAL */}
      <TouchableOpacity
        style={[styles.button, playing && { opacity: 0.5 }]}
        onPress={flipCard}
        disabled={playing}
      >
        <Ionicons name="refresh" size={22} color="#000" />
        <Text style={styles.buttonText}>Girar Carta</Text>
      </TouchableOpacity>

      {/* ÚLTIMO PREMIO */}
      <Text style={styles.lastWinText}>
        Último Premio:{" "}
        <Text
          style={{
            color: lastWin > 0 ? "#00E676" : "#FF5252",
            fontWeight: "900",
          }}
        >
          ${lastWin}
        </Text>
      </Text>

      {/* RESULTADO */}
      {result && <Text style={styles.result}>{result}</Text>}
    </View>
  );
};

export default CardFlipCasino;

const styles = StyleSheet.create({
  tableBackground: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0B6E4F",
    padding: 20,
  },
  tableInner: {
    position: "absolute",
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
    borderRadius: 25,
    borderWidth: 4,
    borderColor: "#FFD700",
  },

  walletBox: {
    position: "absolute",
    top: 40,
    right: 30,
    backgroundColor: "#000",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    zIndex: 10,
  },
  walletText: {
    color: "#FFD700",
    fontSize: 18,
    fontWeight: "900",
  },

  title: {
    fontSize: 28,
    color: "#FFD700",
    fontWeight: "900",
    marginBottom: 15,
  },

  cardContainer: {
    width: 180,
    height: 260,
    backgroundColor: "#222222ff",
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#FFD700",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
    backfaceVisibility: "hidden",
  },
  cardImage: {
    width: 160,
    height: 230,
    resizeMode: "contain",
  },

  choiceRow: {
    flexDirection: "row",
    gap: 30,
    marginBottom: 20,
  },
  choiceButton: {
    borderWidth: 2,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "rgba(20, 76, 13, 0.5)",
  },
  selected: {
    backgroundColor: "rgba(9, 255, 0, 0.15)",
    transform: [{ scale: 1.06 }],
  },
  choiceText: {
    fontSize: 22,
    fontWeight: "900",
  },

  // ⭐ NUEVOS ESTILOS DE APUESTA
  betRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 25,
    gap: 25,
  },
  betBtn: {
    backgroundColor: "#FFD700",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#B8860B",
    elevation: 3,
  },
  betBtnTxt: {
    color: "#000",
    fontSize: 22,
    fontWeight: "900",
  },
  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 8,
    paddingHorizontal: 28,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
  },
  betDisplayTxt: {
    color: "#FFD700",
    fontSize: 22,
    fontWeight: "900",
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
    fontSize: 18,
  },

  lastWinText: {
    marginTop: 20,
    fontSize: 20,
    color: "#fff",
    fontWeight: "700",
  },

  result: {
    fontSize: 18,
    color: "#fff",
    marginTop: 10,
    textAlign: "center",
  },
});
