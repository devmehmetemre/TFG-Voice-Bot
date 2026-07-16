/**
 * Aktif ses kanallarını tutan bellek içi store.
 * Key: voiceChannelId → Value: { ownerId, panelMessageId, channelId }
 */
const channels = new Map();

// ownerId → voiceChannelId (hızlı ters arama için)
const ownerIndex = new Map();

module.exports = {
  set(voiceChannelId, data) {
    channels.set(voiceChannelId, data);
    ownerIndex.set(data.ownerId, voiceChannelId);
  },

  get(voiceChannelId) {
    return channels.get(voiceChannelId) || null;
  },

  getByOwner(ownerId) {
    const channelId = ownerIndex.get(ownerId);
    if (!channelId) return null;
    return { channelId, ...channels.get(channelId) };
  },

  delete(voiceChannelId) {
    const data = channels.get(voiceChannelId);
    if (data) ownerIndex.delete(data.ownerId);
    channels.delete(voiceChannelId);
  },

  has(voiceChannelId) {
    return channels.has(voiceChannelId);
  },

  isOwner(voiceChannelId, userId) {
    const data = channels.get(voiceChannelId);
    return data?.ownerId === userId;
  },

  all() {
    return channels;
  },
};
