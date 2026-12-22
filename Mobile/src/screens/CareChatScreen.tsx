import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { mobileApiClient } from '../api/renalApiClient';
import { useMobileAuth } from '../state/MobileAuthContext';
import { RC_COLORS, RC_RADII } from '../theme/tokens';
import { CareChatMessage } from '../types/renal';

export const CareChatScreen: React.FC = () => {
  const {
    activeProfile,
    activeCadence,
    sessionToken,
  } = useMobileAuth();

  const [messages, setMessages] = useState<CareChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask about potassium/phosphorus food swaps, phosphate binder timing, or your dialysis care plan.',
      timestampLabel: 'Now',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;
    if (!sessionToken) {
      setMessages((prev) => [
        ...prev,
        {
          id: `auth-${Date.now()}`,
          role: 'assistant',
          text: 'Please sign in first to chat with the Care Assistant.',
          timestampLabel: 'Just now',
        },
      ]);
      return;
    }

    if (!activeProfile) {
      setMessages((prev) => [...prev, { id: `profile-${Date.now()}`, role: 'assistant', text: 'Select your care profile before starting a chat.', timestampLabel: 'Just now' }]);
      return;
    }

    const userMsg: CareChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestampLabel: 'Just now',
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setSending(true);

    try {
      const reply = await mobileApiClient.sendChatMessage(sessionToken, {
        messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        profileId: activeProfile.id,
        cadence: activeCadence,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: reply,
          timestampLabel: 'Just now',
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach Care Assistant right now.',
          timestampLabel: 'Error',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.messagesContainer}
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                isUser ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  isUser ? styles.userText : styles.assistantText,
                ]}
              >
                {msg.text}
              </Text>
            </View>
          );
        })}

        {sending && (
          <View style={styles.typingRow}>
            <ActivityIndicator color={RC_COLORS.primary} />
            <Text style={styles.typingText}>Care Assistant is replying...</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about a food or care question..."
          placeholderTextColor={RC_COLORS.textSubtle}
          multiline
        />
        <TouchableOpacity
          style={styles.sendButton}
          disabled={sending}
          onPress={() => {
            void handleSend();
          }}
        >
          <Text style={styles.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: RC_COLORS.canvasWarm,
  },
  scroll: {
    flex: 1,
  },
  messagesContainer: {
    padding: 16,
    gap: 10,
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: RC_RADII.lg,
    padding: 13,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: RC_COLORS.primary,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: RC_COLORS.canvas,
    borderWidth: 1,
    borderColor: RC_COLORS.hairline,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  userText: {
    color: RC_COLORS.onPrimary,
  },
  assistantText: {
    color: RC_COLORS.ink,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingText: {
    fontSize: 13,
    color: RC_COLORS.bodyMuted,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    gap: 10,
    backgroundColor: RC_COLORS.canvas,
    borderTopWidth: 1,
    borderTopColor: RC_COLORS.hairline,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: RC_COLORS.borderStrong,
    borderRadius: RC_RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: RC_COLORS.ink,
  },
  sendButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RC_RADII.md,
    backgroundColor: RC_COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendText: {
    color: RC_COLORS.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
