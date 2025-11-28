import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Alert,
  BackHandler,
  ImageBackground,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { getUserBalance, updateUserBalance } from "../../Apis/supabase";
import { Ionicons } from "@expo/vector-icons";

const CrashX = () => {
  const { user } = useAuth();
  const [multiplier, setMultiplier] = useState(1.0);
  const [crashed, setCrashed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [bet, setBet] = useState(100);

  const [winAmount, setWinAmount] = useState(0);
  const [lastBet, setLastBet] = useState(0);
  const [balance, setBalance] = useState(0);

  const animValue = useRef(new Animated.Value(0)).current;
  const intervalRef = useRef<any>(null);

  // BLOQUEAR SALIDA
  useEffect(() => {
    const backAction = () => {
      if (playing) {
        Alert.alert("⛔", "No puedes salir mientras la apuesta está activa.");
        return true;
      }
      return false;
    };
    const handler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => handler.remove();
  }, [playing]);

  // CARGAR SALDO INICIAL
  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const data = await getUserBalance(user.id);
      setBalance(Number(data.balance || 0));
    };
    load();
  }, []);

  const startGame = async () => {
    if (!user || playing) return;

    const userId = user.id;

    const balanceData = await getUserBalance(userId);
    let currentBalance = balanceData.balance;

    if (currentBalance < bet) {
      Alert.alert("Saldo insuficiente", "No tienes créditos suficientes.");
      return;
    }

    setLastBet(bet);
    setPlaying(true);
    setWithdrawn(false);
    setCrashed(false);
    setMultiplier(1.0);
    setWinAmount(0);

    Animated.timing(animValue, {
      toValue: 1,
      duration: 500,
      easing: Easing.ease,
      useNativeDriver: true,
    }).start();

    const newBalance = currentBalance - bet;
    setBalance(newBalance);
    await updateUserBalance(userId, newBalance, bet, 0);

    intervalRef.current = setInterval(() => {
      setMultiplier((prev) => {
        const next = Number((prev + 0.055 * prev).toFixed(2));
        const crashPoint = Math.random() * 10 + 1.5;

        if (next >= crashPoint) {
          clearInterval(intervalRef.current);
          setCrashed(true);
          setPlaying(false);

          if (!withdrawn) setWinAmount(0);
          return crashPoint;
        }

        return next;
      });
    }, 250);
  };

  const withdraw = async () => {
    if (!user || !playing || withdrawn) return;

    const userId = user.id;

    clearInterval(intervalRef.current);
    const gain = Number((bet * multiplier).toFixed(2));

    const balanceData = await getUserBalance(userId);
    const newBalance = Number(balanceData.balance) + gain;

    await updateUserBalance(userId, newBalance, bet, gain);

    setWithdrawn(true);
    setWinAmount(gain);
    setPlaying(false);
  };

  const reset = () => {
    setMultiplier(1.0);
    setWithdrawn(false);
    setCrashed(false);
    setPlaying(false);
    setWinAmount(0);
  };

  return (
    <ImageBackground
      source={require("../../../assets/cohete.jpg")}
      style={styles.bg}
      resizeMode="cover"
      imageStyle={{ opacity: 1 }}
    >
      <View style={styles.walletBox}>
        <Ionicons name="wallet" size={22} color="#00E5FF" />
        <Text style={styles.walletText}>${balance.toLocaleString()}</Text>
      </View>

      <Text style={styles.title}> CrashX Galaxy</Text>

      <View style={styles.multiplierBox}>
        <Animated.Text
          style={[
            styles.multiplierText,
            crashed && { color: "#FF4040" },
            withdrawn && { color: "#00FF88" },
          ]}
        >
          x{multiplier.toFixed(2)}
        </Animated.Text>
      </View>

      {(winAmount > 0 || crashed) && (
        <View style={[styles.messageBox, crashed ? styles.msgLose : styles.msgWin]}>
          <Text style={styles.messageText}>
            {crashed
              ? "💥 El cohete explotó"
              : `🎉 Ganaste $${winAmount.toFixed(2)} `}
          </Text>
        </View>
      )}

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

      {/* ⭐ NUEVA CAJA DE ÚLTIMA APUESTA */}
      <View style={styles.lastBetBox}>
        <Text style={styles.lastBetTextInside}>
          Última apuesta: <Text style={{ color: "#FFD700" }}>${lastBet}</Text>
        </Text>
      </View>

      <View style={{ marginTop: 30 }}>
        {!playing && !crashed ? (
          <TouchableOpacity style={styles.playBtn} onPress={startGame}>
            <Ionicons name="rocket" size={20} color="#000" />
            <Text style={styles.btnText}>Iniciar Apuesta</Text>
          </TouchableOpacity>
        ) : playing && !withdrawn ? (
          <TouchableOpacity
            style={[styles.playBtn, { backgroundColor: "#00FF88" }]}
            onPressIn={withdraw}
          >
            <Ionicons name="cash-outline" size={20} color="#000" />
            <Text style={styles.btnText}>Retirar</Text>
          </TouchableOpacity>
        ) : (
          crashed && (
            <TouchableOpacity
              style={[styles.playBtn, { backgroundColor: "#FFD700" }]}
              onPress={reset}
            >
              <Ionicons name="refresh" size={20} color="#000" />
              <Text style={styles.btnText}>Jugar de nuevo</Text>
            </TouchableOpacity>
          )
        )}
      </View>
    </ImageBackground>
  );
};

export default CrashX;

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    alignItems: "center",
    paddingTop: 70,
  },

  walletBox: {
    position: "absolute",
    top: 30,
    right: 20,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#00E5FF",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  walletText: {
    color: "#00E5FF",
    fontSize: 17,
    fontWeight: "900",
  },

  title: {
    fontSize: 31,
    fontWeight: "900",
    color: "#FFFFFF",
    marginBottom: 30,
    textShadowColor: "#00E5FF",
    textShadowRadius: 14,
  },

  multiplierBox: {
    padding: 22,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 20,
    borderColor: "#7DF9FF",
    borderWidth: 1.5,
    marginBottom: 20,
  },
  multiplierText: {
    fontSize: 60,
    fontWeight: "900",
    color: "#7DF9FF",
  },

  messageBox: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 10,
  },
  msgWin: {
    backgroundColor: "rgba(0,255,120,0.25)",
    borderColor: "#00FF88",
    borderWidth: 1,
  },
  msgLose: {
    backgroundColor: "rgba(255,60,60,0.25)",
    borderColor: "#FF4040",
    borderWidth: 1,
  },
  messageText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },

  betRow: {
    marginTop: 25,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  betBtn: {
    backgroundColor: "#7DF9FF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  betBtnTxt: {
    color: "#000",
    fontWeight: "900",
    fontSize: 22,
  },
  betDisplay: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 10,
    paddingHorizontal: 35,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7DF9FF",
  },
  betDisplayTxt: {
    fontSize: 24,
    fontWeight: "900",
    color: "#7DF9FF",
  },

  /* ⭐ NUEVA CAJA DE ÚLTIMA APUESTA */
  lastBetBox: {
    marginTop: 15,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7DF9FF",
  },
  lastBetTextInside: {
    fontSize: 18,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
  },

  playBtn: {
    flexDirection: "row",
    backgroundColor: "#7DF9FF",
    paddingVertical: 14,
    paddingHorizontal: 26,
    borderRadius: 30,
    alignItems: "center",
    gap: 10,
  },
  btnText: {
    color: "#000",
    fontWeight: "900",
    fontSize: 16,
  },
});
