const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const config = require('./config');
const store = require('./voiceStore');
const { buildPanel } = require('./panelBuilder');

/**
 * Tüm vc_ buton etkileşimlerini işler.
 */
async function handleButton(interaction) {
  const { customId, member, guild } = interaction;

  // Kullanıcının aktif kanalını bul
  const ownerData = store.getByOwner(member.id);

  // claim butonu özel durum — sahipsiz kanallarda da çalışır
  if (customId === 'vc_claim') {
    return await handleClaim(interaction);
  }

  // Diğer butonlar için sahip olup olmadığını kontrol et
  if (!ownerData) {
    return interaction.reply({
      content: '❌ Aktif bir ses kanalın yok. Önce kanal oluştur.',
      ephemeral: true,
    });
  }

  const voiceChannel = guild.channels.cache.get(ownerData.channelId);
  if (!voiceChannel) {
    store.delete(ownerData.channelId);
    return interaction.reply({ content: '❌ Kanalın artık mevcut değil.', ephemeral: true });
  }

  switch (customId) {
    case 'vc_rename':     return await handleRename(interaction, voiceChannel, ownerData);
    case 'vc_limit':      return await handleLimit(interaction, voiceChannel, ownerData);
    case 'vc_privacy':    return await handlePrivacy(interaction, voiceChannel, ownerData, member);
    case 'vc_waitroom':   return await handleWaitroom(interaction, voiceChannel, ownerData, member);
    case 'vc_chat':       return await handleChat(interaction, voiceChannel, ownerData);
    case 'vc_trust':      return await handleTrust(interaction, voiceChannel);
    case 'vc_untrust':    return await handleUntrust(interaction, voiceChannel);
    case 'vc_invite':     return await handleInvite(interaction, voiceChannel);
    case 'vc_mute':       return await handleMute(interaction, voiceChannel);
    case 'vc_region':     return await handleRegion(interaction, voiceChannel);
    case 'vc_ban':        return await handleBan(interaction, voiceChannel, ownerData);
    case 'vc_unban':      return await handleUnban(interaction, voiceChannel, ownerData);
    case 'vc_transfer':   return await handleTransfer(interaction, voiceChannel, ownerData);
    case 'vc_delete':     return await handleDelete(interaction, voiceChannel, ownerData, member, guild);
    default: break;
  }
}

// ─── Modal Submit Handler ─────────────────────────────────────────────────────
async function handleModalSubmit(interaction) {
  const { customId, member, guild } = interaction;

  if (customId === 'modal_rename') {
    const ownerData = store.getByOwner(member.id);
    if (!ownerData) return interaction.reply({ content: '❌ Aktif kanal yok.', ephemeral: true });

    const voiceChannel = guild.channels.cache.get(ownerData.channelId);
    const newName = interaction.fields.getTextInputValue('input_name');

    await voiceChannel.setName(newName);
    ownerData.channelName = newName;
    store.set(ownerData.channelId, ownerData);

    await updatePanel(interaction, guild, ownerData, member);
    return interaction.reply({ content: `✅ Kanal adı **${newName}** olarak değiştirildi.`, ephemeral: true });
  }

  if (customId === 'modal_limit') {
    const ownerData = store.getByOwner(member.id);
    if (!ownerData) return interaction.reply({ content: '❌ Aktif kanal yok.', ephemeral: true });

    const voiceChannel = guild.channels.cache.get(ownerData.channelId);
    const raw = interaction.fields.getTextInputValue('input_limit');
    const limit = parseInt(raw);

    if (isNaN(limit) || limit < 0 || limit > 99) {
      return interaction.reply({ content: '❌ Geçersiz limit. 0 (sınırsız) ile 99 arasında bir sayı gir.', ephemeral: true });
    }

    await voiceChannel.setUserLimit(limit);
    ownerData.userLimit = limit;
    store.set(ownerData.channelId, ownerData);

    await updatePanel(interaction, guild, ownerData, member);
    const limitText = limit === 0 ? 'Sınırsız' : `${limit} kişi`;
    return interaction.reply({ content: `✅ Kişi limiti **${limitText}** olarak ayarlandı.`, ephemeral: true });
  }

  if (customId === 'modal_transfer') {
    const ownerData = store.getByOwner(member.id);
    if (!ownerData) return interaction.reply({ content: '❌ Aktif kanal yok.', ephemeral: true });

    const voiceChannel = guild.channels.cache.get(ownerData.channelId);
    const targetId = interaction.fields.getTextInputValue('input_transfer_id').trim();
    const target = voiceChannel.members.get(targetId);

    if (!target) {
      return interaction.reply({ content: '❌ Bu kullanıcı kanalında bulunmuyor veya ID yanlış.', ephemeral: true });
    }

    // Eski sahibin yetkilerini düşür
    await voiceChannel.permissionOverwrites.edit(member.id, {
      ManageChannels: null, MuteMembers: null, DeafenMembers: null, MoveMembers: null,
    });

    // Yeni sahibi ayarla
    ownerData.ownerId = target.id;
    store.set(ownerData.channelId, ownerData);

    await voiceChannel.permissionOverwrites.edit(target.id, {
      ManageChannels: true, MuteMembers: true, DeafenMembers: true, MoveMembers: true,
    });

    return interaction.reply({ content: `✅ Kanal sahipliği **${target.displayName}**'e devredildi.`, ephemeral: true });
  }
}

// ─── Select Menu Handler ──────────────────────────────────────────────────────
async function handleSelectMenu(interaction) {
  const { customId, member, guild, values } = interaction;

  const ownerData = store.getByOwner(member.id);
  if (!ownerData) return interaction.reply({ content: '❌ Aktif kanal yok.', ephemeral: true });
  const voiceChannel = guild.channels.cache.get(ownerData.channelId);

  if (customId === 'select_trust') {
    const userId = values[0];
    await voiceChannel.permissionOverwrites.edit(userId, {
      ViewChannel: true, Connect: true, Speak: true,
    });
    return interaction.reply({ content: `✅ <@${userId}> güvenilir olarak işaretlendi.`, ephemeral: true });
  }

  if (customId === 'select_untrust') {
    const userId = values[0];
    await voiceChannel.permissionOverwrites.edit(userId, {
      ManageChannels: null, MuteMembers: null,
    });
    return interaction.reply({ content: `✅ <@${userId}> güvenilir listesinden çıkarıldı.`, ephemeral: true });
  }

  if (customId === 'select_mute') {
    const userId = values[0];
    const target = voiceChannel.members.get(userId);
    if (target) {
      await target.voice.setMute(true);
      return interaction.reply({ content: `🔇 <@${userId}> sessize alındı.`, ephemeral: true });
    }
    return interaction.reply({ content: '❌ Kullanıcı kanalda değil.', ephemeral: true });
  }

  if (customId === 'select_ban') {
    const userId = values[0];
    await voiceChannel.permissionOverwrites.edit(userId, {
      ViewChannel: false, Connect: false,
    });
    const target = voiceChannel.members.get(userId);
    if (target) await target.voice.disconnect();
    return interaction.reply({ content: `🚫 <@${userId}> kanaldan yasaklandı.`, ephemeral: true });
  }

  if (customId === 'select_unban') {
    const userId = values[0];
    await voiceChannel.permissionOverwrites.delete(userId);
    return interaction.reply({ content: `✅ <@${userId}>'nin yasağı kaldırıldı.`, ephemeral: true });
  }

  if (customId === 'select_region') {
    const region = values[0];
    await voiceChannel.setRTCRegion(region === 'auto' ? null : region);
    const regionNames = {
      auto: 'Otomatik', brazil: 'Brezilya', europe: 'Avrupa',
      hongkong: 'Hong Kong', india: 'Hindistan', japan: 'Japonya',
      rotterdam: 'Rotterdam', russia: 'Rusya', singapore: 'Singapur',
      southafrica: 'Güney Afrika', sydney: 'Sidney', 'us-central': 'ABD Merkez',
      'us-east': 'ABD Doğu', 'us-south': 'ABD Güney', 'us-west': 'ABD Batı',
    };
    return interaction.reply({ content: `🌐 Bölge **${regionNames[region] || region}** olarak ayarlandı.`, ephemeral: true });
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Buton İşleyicileri
// ──────────────────────────────────────────────────────────────────────────────

async function handleRename(interaction, voiceChannel, ownerData) {
  const modal = new ModalBuilder()
    .setCustomId('modal_rename')
    .setTitle('📢 Kanal Adını Değiştir');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('input_name')
        .setLabel('Yeni kanal adı')
        .setStyle(TextInputStyle.Short)
        .setValue(ownerData.channelName || voiceChannel.name)
        .setMaxLength(100)
        .setRequired(true)
    )
  );

  await interaction.showModal(modal);
}

async function handleLimit(interaction, voiceChannel, ownerData) {
  const modal = new ModalBuilder()
    .setCustomId('modal_limit')
    .setTitle('👥 Kişi Limiti Ayarla');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('input_limit')
        .setLabel('Kişi limiti (0 = sınırsız, max 99)')
        .setStyle(TextInputStyle.Short)
        .setValue(String(ownerData.userLimit || 0))
        .setMaxLength(2)
        .setRequired(true)
    )
  );

  await interaction.showModal(modal);
}

async function handlePrivacy(interaction, voiceChannel, ownerData, member) {
  const isLocked = ownerData.isLocked;

  if (isLocked) {
    // Kilidi aç
    await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: true, ViewChannel: true,
    });
    ownerData.isLocked = false;
  } else {
    // Kilitle
    await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: false,
    });
    ownerData.isLocked = true;
  }

  store.set(ownerData.channelId, ownerData);
  const msg = isLocked ? '🔓 Kanal kilidi açıldı. Herkes girebilir.' : '🔒 Kanal kilitlendi. Sadece davet edilenler girebilir.';
  await updatePanel(interaction, interaction.guild, ownerData, member);
  return interaction.reply({ content: msg, ephemeral: true });
}

async function handleWaitroom(interaction, voiceChannel, ownerData, member) {
  // Stage channel benzeri bekleme odası simülasyonu
  // Bekleme odası: @everyone sadece görür ama bağlanamaz, sahibi onaylayarak ekler
  const hasWaitroom = ownerData.hasWaitroom;

  if (hasWaitroom) {
    await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: ownerData.isLocked ? false : true,
    });
    ownerData.hasWaitroom = false;
    await interaction.reply({ content: '⏰ Bekleme odası devre dışı bırakıldı.', ephemeral: true });
  } else {
    await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      Connect: false, ViewChannel: true,
    });
    ownerData.hasWaitroom = true;
    await interaction.reply({ content: '⏰ Bekleme odası aktif! Kullanıcılar bağlanmadan önce senin onayını bekleyecek.', ephemeral: true });
  }

  store.set(ownerData.channelId, ownerData);
}

async function handleChat(interaction, voiceChannel, ownerData) {
  // Ses kanalına bağlı text kanalı zaten var Discord'da (Thread gibi)
  // Sadece bilgi ver
  await interaction.reply({
    content: `💬 Ses kanalının içinde zaten bir metin sohbeti bulunuyor!\n` +
             `Ses kanalına gir ve kanal başlığına tıkla.`,
    ephemeral: true,
  });
}

async function handleTrust(interaction, voiceChannel) {
  const select = new UserSelectMenuBuilder()
    .setCustomId('select_trust')
    .setPlaceholder('Güvenilir olarak işaretle...')
    .setMinValues(1)
    .setMaxValues(1);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({
    content: '✅ Güvenilir yapmak istediğin kullanıcıyı seç:',
    components: [row],
    ephemeral: true,
  });
}

async function handleUntrust(interaction, voiceChannel) {
  const select = new UserSelectMenuBuilder()
    .setCustomId('select_untrust')
    .setPlaceholder('Güvenilir listesinden çıkar...')
    .setMinValues(1)
    .setMaxValues(1);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({
    content: '❌ Güvenilir listesinden çıkarmak istediğin kullanıcıyı seç:',
    components: [row],
    ephemeral: true,
  });
}

async function handleInvite(interaction, voiceChannel) {
  const invite = await voiceChannel.createInvite({ maxAge: 300, maxUses: 1 });
  await interaction.reply({
    content: `📨 Davet linki oluşturuldu (5 dk geçerli, 1 kullanım):\n${invite.url}`,
    ephemeral: true,
  });
}

async function handleMute(interaction, voiceChannel) {
  const members = voiceChannel.members
    .filter(m => m.id !== interaction.user.id)
    .map(m => ({ label: m.displayName, value: m.id }));

  if (members.length === 0) {
    return interaction.reply({ content: '❌ Kanalda başka kimse yok.', ephemeral: true });
  }

  const select = new UserSelectMenuBuilder()
    .setCustomId('select_mute')
    .setPlaceholder('Sessize almak istediğin kişiyi seç...')
    .setMinValues(1)
    .setMaxValues(1);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({ content: '🔇 Kimi sessize almak istiyorsun?', components: [row], ephemeral: true });
}

async function handleRegion(interaction, voiceChannel) {
  const regions = [
    { label: '🌍 Otomatik', value: 'auto' },
    { label: '🇪🇺 Avrupa', value: 'europe' },
    { label: '🇷🇺 Rusya', value: 'russia' },
    { label: '🇧🇷 Brezilya', value: 'brazil' },
    { label: '🇺🇸 ABD Doğu', value: 'us-east' },
    { label: '🇺🇸 ABD Batı', value: 'us-west' },
    { label: '🇯🇵 Japonya', value: 'japan' },
    { label: '🇸🇬 Singapur', value: 'singapore' },
    { label: '🇦🇺 Sidney', value: 'sydney' },
    { label: '🇿🇦 Güney Afrika', value: 'southafrica' },
  ];

  const select = new StringSelectMenuBuilder()
    .setCustomId('select_region')
    .setPlaceholder('Bölge seç...')
    .addOptions(regions);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({ content: '🌐 Ses sunucusu bölgeni seç:', components: [row], ephemeral: true });
}

async function handleBan(interaction, voiceChannel, ownerData) {
  const select = new UserSelectMenuBuilder()
    .setCustomId('select_ban')
    .setPlaceholder('Yasaklamak istediğin kişiyi seç...')
    .setMinValues(1)
    .setMaxValues(1);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({ content: '🚫 Kimi yasaklamak istiyorsun?', components: [row], ephemeral: true });
}

async function handleUnban(interaction, voiceChannel, ownerData) {
  const select = new UserSelectMenuBuilder()
    .setCustomId('select_unban')
    .setPlaceholder('Yasağını kaldırmak istediğin kişiyi seç...')
    .setMinValues(1)
    .setMaxValues(1);

  const row = new ActionRowBuilder().addComponents(select);
  await interaction.reply({ content: '✅ Kimin yasağını kaldırmak istiyorsun?', components: [row], ephemeral: true });
}

async function handleClaim(interaction) {
  const { member, guild } = interaction;

  // Kullanıcının bulunduğu ses kanalını bul
  const voiceState = member.voice;
  if (!voiceState?.channelId) {
    return interaction.reply({ content: '❌ Bir ses kanalında değilsin.', ephemeral: true });
  }

  const channelId = voiceState.channelId;
  const data = store.get(channelId);

  if (!data) {
    return interaction.reply({ content: '❌ Bu kanal yönetilmiyor.', ephemeral: true });
  }

  // Sahibi hâlâ kanalda mı?
  const voiceChannel = guild.channels.cache.get(channelId);
  const ownerInChannel = voiceChannel.members.has(data.ownerId);

  if (ownerInChannel) {
    return interaction.reply({ content: '❌ Kanal sahibi hâlâ kanalda. Sahiplenemezsın.', ephemeral: true });
  }

  // Sahipliği devral
  data.ownerId = member.id;
  store.set(channelId, data);

  await voiceChannel.permissionOverwrites.edit(member.id, {
    ManageChannels: true, MuteMembers: true, DeafenMembers: true, MoveMembers: true,
  });

  return interaction.reply({ content: '👑 Kanal sahipliği sana devredildi!', ephemeral: true });
}

async function handleTransfer(interaction, voiceChannel, ownerData) {
  const modal = new ModalBuilder()
    .setCustomId('modal_transfer')
    .setTitle('🔀 Kanalı Devret');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('input_transfer_id')
        .setLabel('Devredeceğin kişinin Discord ID\'si')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Örn: 123456789012345678')
        .setRequired(true)
    )
  );

  await interaction.showModal(modal);
}

async function handleDelete(interaction, voiceChannel, ownerData, member, guild) {
  // Panel mesajını sil
  if (ownerData.panelMessageId) {
    try {
      const panelCh = guild.channels.cache.get(config.panelChannelId);
      const msg = await panelCh?.messages.fetch(ownerData.panelMessageId);
      await msg?.delete();
    } catch {}
  }

  store.delete(ownerData.channelId);

  try { await voiceChannel.delete(); } catch {}

  return interaction.reply({ content: '🗑️ Kanal silindi.', ephemeral: true });
}

// ──────────────────────────────────────────────────────────────────────────────
// Panel Güncelleme Yardımcısı
// ──────────────────────────────────────────────────────────────────────────────
async function updatePanel(interaction, guild, ownerData, member) {
  try {
    const panelCh = guild.channels.cache.get(config.panelChannelId);
    if (!panelCh || !ownerData.panelMessageId) return;

    const msg = await panelCh.messages.fetch(ownerData.panelMessageId);
    if (!msg) return;

    const { embed, components } = buildPanel(member, ownerData.channelName, ownerData.userLimit);
    await msg.edit({ embeds: [embed], components });
  } catch {}
}

module.exports = { handleButton, handleModalSubmit, handleSelectMenu };
