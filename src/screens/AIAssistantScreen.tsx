import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from "react-native";

import { sendMessageToAI, getHistory, clearHistory, getInstallationId, HistoryEntry } from "../services/api";

interface ChatMessage {
  id: string;
  text: string;
  sender: "user" | "ai";
}

export default function AIAssistantScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      text: "Hi! I'm your SalesFinder AI beauty assistant. How can I help you today?",
      sender: "ai"
    }
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [userId, setUserId] = useState("");
  const sendingRef = useRef(false);

  async function refreshHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const [entries, id] = await Promise.all([getHistory(), getInstallationId()]);
      setHistory(entries);
      setUserId(id);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : "Unable to load history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => { void refreshHistory(); }, []);

  async function handleClearHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      await clearHistory();
      setHistory([]);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : "Unable to clear history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  const handleSend = async () => {
    const message = input.trim();

    if (!message || sendingRef.current) return;

    sendingRef.current = true;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text: message,
      sender: "user"
    };

    setMessages(previous => [...previous, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const conversation = messages
        .filter(item => item.id !== "welcome")
        .map(item => ({ role: item.sender, text: item.text }));
      const reply = await sendMessageToAI(message, conversation, userId || await getInstallationId());

      setMessages(previous => [
        ...previous,
        {
          id: (Date.now() + 1).toString(),
          text: reply,
          sender: "ai"
        }
      ]);
    } catch (error) {
      setMessages(previous => [
        ...previous,
        {
          id: (Date.now() + 1).toString(),
          text: error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
          sender: "ai"
        }
      ]);
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.homeButton} onPress={() => router.replace("/")} accessibilityRole="button" accessibilityLabel="Back to Home">
          <Text style={styles.homeButtonText}>‹ Back to Home</Text>
        </TouchableOpacity>
        <Text style={styles.title}>AI Beauty Assistant</Text>
        <Text style={styles.subtitle}>
          Your personal beauty shopping assistant
        </Text>
      </View>

      <View style={styles.historyPanel}>
        <View style={styles.historyHeading}>
          <Text style={styles.historyTitle}>Your recent activity</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={handleClearHistory} disabled={historyLoading}>
              <Text style={styles.clearHistory}>Clear history</Text>
            </TouchableOpacity>
          )}
        </View>
        {historyLoading ? (
          <ActivityIndicator size="small" color="#8B5E83" />
        ) : historyError ? (
          <Text style={styles.historyHint}>{historyError}</Text>
        ) : history.length === 0 ? (
          <Text style={styles.historyHint}>No history yet. Search for a product to get personalised suggestions.</Text>
        ) : (
          <Text style={styles.historyHint} numberOfLines={2}>
            {history.slice(0, 4).map(entry => entry.type === "search"
              ? `Search: ${entry.query}`
              : `Viewed: ${entry.product?.name}`).join(" · ")}
          </Text>
        )}
      </View>

      <ScrollView
        style={styles.chat}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map(message => (
          <View
            key={message.id}
            style={[
              styles.message,
              message.sender === "user"
                ? styles.userMessage
                : styles.aiMessage
            ]}
          >
            <Text
              style={[
                styles.messageText,
                message.sender === "user"
                  ? styles.userText
                  : styles.aiText
              ]}
            >
              {message.text}
            </Text>
          </View>
        ))}

        {loading && (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color="#8B5E83" />
            <Text style={styles.loadingText}>SalesFinder AI is thinking...</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask about skincare, makeup, perfume or haircare..."
          placeholderTextColor="#999"
          multiline
          maxLength={1000}
          editable={!loading}
          submitBehavior="submit"
          onSubmitEditing={() => { void handleSend(); }}
          onKeyPress={event => {
            if (Platform.OS !== "web") return;
            const keyEvent = event as unknown as {
              key?: string;
              shiftKey?: boolean;
              nativeEvent?: { key?: string; shiftKey?: boolean };
              preventDefault?: () => void;
            };
            const key = keyEvent.key ?? keyEvent.nativeEvent?.key;
            const shiftKey = keyEvent.shiftKey ?? keyEvent.nativeEvent?.shiftKey;
            if (key === "Enter" && !shiftKey) {
              keyEvent.preventDefault?.();
              void handleSend();
            }
          }}
        />

        <TouchableOpacity
          style={[styles.sendButton, loading && styles.disabledButton]}
          onPress={handleSend}
          disabled={loading || !input.trim()}
        >
          <Text style={styles.sendButtonText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF9FC"
  },
  header: {
    padding: 22,
    backgroundColor: "#F5E8F0"
  },
  homeButton: { alignSelf: "flex-start", paddingVertical: 5, paddingRight: 10, marginBottom: 5 },
  homeButtonText: { color: "#65483F", fontSize: 13, fontWeight: "700" },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#56384E"
  },
  subtitle: {
    marginTop: 5,
    color: "#765D70",
    fontSize: 14
  },
  historyPanel: { paddingHorizontal: 16, paddingVertical: 11, backgroundColor: "#FFFCFE", borderBottomWidth: 1, borderBottomColor: "#EEE5EB" },
  historyHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 },
  historyTitle: { fontWeight: "bold", color: "#56384E", fontSize: 13 },
  clearHistory: { color: "#8B5E83", fontSize: 13, fontWeight: "600" },
  historyHint: { color: "#765D70", fontSize: 12, lineHeight: 17 },
  chat: {
    flex: 1
  },
  chatContent: {
    padding: 16,
    gap: 12
  },
  message: {
    maxWidth: "85%",
    padding: 14,
    borderRadius: 18
  },
  userMessage: {
    alignSelf: "flex-end",
    backgroundColor: "#8B5E83",
    borderBottomRightRadius: 4
  },
  aiMessage: {
    alignSelf: "flex-start",
    backgroundColor: "#F0E7EE",
    borderBottomLeftRadius: 4
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22
  },
  userText: {
    color: "#FFFFFF"
  },
  aiText: {
    color: "#3D303A"
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10
  },
  loadingText: {
    color: "#765D70",
    fontSize: 13
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEE5EB"
  },
  input: {
    flex: 1,
    minHeight: 45,
    maxHeight: 100,
    backgroundColor: "#F7F2F5",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14
  },
  sendButton: {
    backgroundColor: "#8B5E83",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14
  },
  disabledButton: {
    opacity: 0.5
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold"
  }
});
