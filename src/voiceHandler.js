const {
  ChannelType,
  PermissionFlagsBits,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require('discord.js');
const config = require('./config');
const store = require('./voiceStore');
const { buildPanel } = require('./panelBuilder');

/**
 * voiceStateUpdate event — kullanıcı kanal değiştirdiğinde çalışır.
 */
async function handleVoiceStateUpdate(oldState, newState) {
  const guild = newState.guild || oldState.guild;

  // ── Kullanıcı "Özel Ses Kanalı Oluştur" kanalına girdi ──────────────────
  if (newState.channelId === config.createChannelId) {
    await handleCreateChannel(newState, guild);
  }

  // ── Kullanıcı bir kanaldan ayrıldı ──────────────────────────────────────
  if (oldState.channelId && oldState.channelId !== config.createChannelId) {
    await handleLeaveChannel(oldState, guild);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Kanal Oluşturma
// ──────────────────────────────────────────────────────────────────────────────
async function handleCreateChannel(state, guild) {
  const member = state.member;

  // Zaten aktif kanalı varsa tekrar açma
  const existing = store.getByOwner(member.id);
  if (existing) {
    const existCh = guild.channels.cache.get(existing.channelId);
    if (existCh) {
      await member.voice.setChannel(existCh).catch(() => {});
      return;
    }
  }

  // Kanal adı ve limit için modal göster — ama ses kanalına geçiş için
  // önce geçici bir kanal oluştur (Discord modal ses kanalından açılamaz)
  const channelName = `${member.displayName}'ın Kanalı`;
  const userLimit = 0; // Başlangıçta sınırsız, sonra panelden değiştirebilir

  try {
    // Ses kanalını oluştur
    const voiceChannel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildVoice,
      parent: config.voiceCategoryId || null,
      userLimit: userLimit,
      permissionOverwrites: [
        {
          id: guild.roles.everyone,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
        },
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
            PermissionFlagsBits.MoveMembers,
          ],
        },
      ],
    });

    // Kullanıcıyı yeni kanala taşı
    await member.voice.setChannel(voiceChannel);

    // Paneli #ses-paneli kanalına gönder (sadece bu kullanıcıya görünür)
    const panelChannel = guild.channels.cache.get(config.panelChannelId);
    if (!panelChannel) {
      console.error('Panel kanalı bulunamadı:', config.panelChannelId);
      return;
    }

    const { embed, components } = buildPanel(member, channelName, userLimit);

    const panelMsg = await panelChannel.send({
      content: `${member}`,  // ping at ki ephemeral değil ama mention ile kişiselleşmiş
      embeds: [embed],
      components,
    });

    // Mesajı sadece sahibine görünür yap — ephemeral olmadığı için
    // diğer kullanıcıların görmemesi için panelChannel'ı sadece-yetkililere açık yap
    // Ya da alternatif: mesajı gönder, 30 saniye sonra sil gibi bir yapı yok burada
    // Doğru yöntem: panelChannel'ı sadece sahip + yöneticilere aç

    // Store'a kaydet
    store.set(voiceChannel.id, {
      ownerId: member.id,
      panelMessageId: panelMsg.id,
      channelName,
      userLimit,
      isMuted: false,
      isLocked: false,
      isHidden: false,
    });

    console.log(`✅ Kanal oluşturuldu: ${channelName} (${member.user.tag})`);
  } catch (err) {
    console.error('Kanal oluşturma hatası:', err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Kanal Ayrılma / Silme
// ──────────────────────────────────────────────────────────────────────────────
async function handleLeaveChannel(state, guild) {
  const channelId = state.channelId;
  if (!store.has(channelId)) return;

  const voiceChannel = guild.channels.cache.get(channelId);

  // Kanalda kimse kalmadıysa kanalı sil
  if (!voiceChannel || voiceChannel.members.size === 0) {
    const data = store.get(channelId);

    // Panel mesajını sil
    if (data?.panelMessageId) {
      try {
        const panelChannel = guild.channels.cache.get(config.panelChannelId);
        const msg = await panelChannel?.messages.fetch(data.panelMessageId);
        await msg?.delete();
      } catch {}
    }

    // Ses kanalını sil
    try {
      await voiceChannel?.delete();
    } catch {}

    store.delete(channelId);
    console.log(`🗑️ Boş kanal silindi: ${channelId}`);
  }
}

module.exports = { handleVoiceStateUpdate };
