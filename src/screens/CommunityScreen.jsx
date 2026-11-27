import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from "react-native";
import {
  ThumbsUp,
  MessageSquare,
  Plus,
  X,
  CheckCircle2,
  WifiOff,
  Send,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";

export default function CommunityScreen() {
  const { colors } = useTheme();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  // Ask question modal
  const [askModal, setAskModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCrop, setNewCrop] = useState("Potato");
  const [posting, setPosting] = useState(false);

  // Detail + reply modal
  const [activePost, setActivePost] = useState(null);
  const [comments, setComments] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const loadPosts = useCallback(async () => {
    try {
      const res = await fetchWithCache("community_posts", async () => {
        const r = await api.get("/community/posts", { params: { limit: 25 } });
        return r.data?.posts || r.data?.data?.posts || [];
      });
      setPosts(Array.isArray(res.data) ? res.data : []);
      setOfflineInfo(res.fromCache ? formatCacheTime(res.updatedAt) : null);
    } catch (err) {
      console.warn("Load community failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleLikePost = async (id) => {
    try {
      await api.post(`/community/posts/${id}/like`);
      loadPosts();
    } catch (_) {}
  };

  const handleCreatePost = async () => {
    if (newTitle.trim().length < 5 || newBody.trim().length < 10) {
      Alert.alert("More Details Needed", "Enter a title and clear question description.");
      return;
    }
    setPosting(true);
    try {
      await api.post("/community/posts", {
        title: newTitle.trim(),
        content: newBody.trim(),
        crop: newCrop.trim(),
      });
      setAskModal(false);
      setNewTitle("");
      setNewBody("");
      loadPosts();
    } catch (err) {
      Alert.alert("Post Failed", err.response?.data?.message || "Could not publish question.");
    } finally {
      setPosting(false);
    }
  };

  const openPostDetail = async (post) => {
    setActivePost(post);
    setComments(post.comments || []);
    try {
      const r = await api.get(`/community/posts/${post._id}`);
      const full = r.data?.post || r.data;
      if (full) {
        setActivePost(full);
        setComments(r.data?.comments || full.comments || []);
      }
    } catch (_) {}
  };

  const handleSendReply = async () => {
    if (!replyText.trim() || !activePost) return;
    setSendingReply(true);
    try {
      await api.post(`/community/posts/${activePost._id}/comments`, {
        content: replyText.trim(),
      });
      setReplyText("");
      await openPostDetail(activePost);
      loadPosts();
    } catch (err) {
      Alert.alert("Error", err.response?.data?.message || "Could not post reply.");
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            Farmer Community
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Ask experts &amp; share field solutions
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setAskModal(true)}>
          <Plus size={16} color="#fff" />
          <Text style={styles.addBtnText}>Ask</Text>
        </TouchableOpacity>
      </View>

      {offlineInfo && (
        <View style={[styles.offlineBanner, { marginHorizontal: 16 }]}>
          <WifiOff size={14} color="#f59e0b" />
          <Text style={styles.offlineText}>
            Offline Mode • Cached {offlineInfo}
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPosts();
              }}
              tintColor="#10b981"
            />
          }
          ListEmptyComponent={
            <Text style={{ color: colors.textSecondary, textAlign: "center", marginTop: 32 }}>
              No community discussions yet.
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openPostDetail(item)}
              style={[
                styles.postCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={{ color: "#10b981", fontSize: 11, fontWeight: "700" }}>
                  {item.crop || "General"}
                </Text>
                {item.isSolved && (
                  <View style={styles.solvedBadge}>
                    <CheckCircle2 size={12} color="#10b981" />
                    <Text style={{ color: "#10b981", fontSize: 10, fontWeight: "700" }}>
                      Solved
                    </Text>
                  </View>
                )}
              </View>

              <Text style={[styles.postTitle, { color: colors.textPrimary }]}>
                {item.title}
              </Text>
              <Text
                style={{ color: colors.textSecondary, fontSize: 13 }}
                numberOfLines={2}
              >
                {item.content || item.description}
              </Text>

              <View style={[styles.postFooter, { borderColor: colors.border }]}>
                <TouchableOpacity
                  onPress={() => handleLikePost(item._id)}
                  style={styles.metaRow}
                >
                  <ThumbsUp size={14} color={colors.textMuted} />
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {item.likes?.length ?? item.likesCount ?? 0}
                  </Text>
                </TouchableOpacity>
                <View style={styles.metaRow}>
                  <MessageSquare size={14} color={colors.textMuted} />
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {item.commentsCount ?? item.comments?.length ?? 0} answers
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* ASK QUESTION MODAL */}
      <Modal visible={askModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Ask Community
              </Text>
              <TouchableOpacity onPress={() => setAskModal(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Crop (e.g. Potato, Watermelon)"
              placeholderTextColor={colors.textMuted}
              value={newCrop}
              onChangeText={setNewCrop}
            />
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Question title"
              placeholderTextColor={colors.textMuted}
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <TextInput
              style={[
                styles.input,
                {
                  minHeight: 88,
                  textAlignVertical: "top",
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Describe symptoms, weather, or stage..."
              placeholderTextColor={colors.textMuted}
              multiline
              value={newBody}
              onChangeText={setNewBody}
            />

            <TouchableOpacity
              style={[styles.saveBtn, posting && { opacity: 0.65 }]}
              onPress={handleCreatePost}
              disabled={posting}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {posting ? "Publishing..." : "Publish Question"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* POST DETAIL MODAL */}
      <Modal visible={Boolean(activePost)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                maxHeight: "82%",
                backgroundColor: colors.bgSurface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text
                style={[styles.modalTitle, { color: colors.textPrimary, flex: 1 }]}
                numberOfLines={2}
              >
                {activePost?.title}
              </Text>
              <TouchableOpacity onPress={() => setActivePost(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              {activePost?.content || activePost?.description}
            </Text>

            <FlatList
              data={comments}
              keyExtractor={(c, i) => c._id || String(i)}
              style={{ maxHeight: 220 }}
              ListEmptyComponent={
                <Text style={{ color: colors.textMuted, fontSize: 12, paddingVertical: 10 }}>
                  No answers yet. Be the first to reply!
                </Text>
              }
              renderItem={({ item: c }) => (
                <View style={[styles.commentRow, { borderColor: colors.border }]}>
                  <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: "700" }}>
                    {c.author?.name || "Farmer"}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                    {c.content}
                  </Text>
                </View>
              )}
            />

            <View style={styles.replyBar}>
              <TextInput
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Write a helpful reply..."
                placeholderTextColor={colors.textMuted}
                value={replyText}
                onChangeText={setReplyText}
              />
              <TouchableOpacity
                style={styles.sendBtn}
                onPress={handleSendReply}
                disabled={sendingReply}
              >
                <Send size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  heading: { fontSize: 20, fontWeight: "700" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(245,158,11,0.12)",
    marginBottom: 8,
  },
  offlineText: { color: "#f59e0b", fontSize: 12, fontWeight: "600" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  postCard: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  solvedBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
  postTitle: { fontSize: 15, fontWeight: "700" },
  postFooter: {
    flexDirection: "row",
    gap: 18,
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 2,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  commentRow: { borderTopWidth: 1, paddingVertical: 8, gap: 2 },
  replyBar: { flexDirection: "row", gap: 8, alignItems: "center" },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
});
