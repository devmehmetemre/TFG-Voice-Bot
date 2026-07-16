const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const config = require('./config');

/**
 * Ses kontrol paneli embed + buton satırları oluşturur.
 */
function buildPanel(owner, channelName, userLimit) {
  const limitText = userLimit === 0 ? 'Sınırsız' : `${userLimit} kişi`;

  const embed = new EmbedBuilder()
    .setColor(config.colors.primary)
    .setTitle('🎙️ Ses Kanalı Kontrol Paneli')
    .setDescription(
      `**${owner.displayName}** adına özel ses kanalı oluşturuldu.\n` +
      `Bu panel sadece sana görünür. Kanalını buradan yönetebilirsin.`
    )
    .addFields(
      { name: '📢 Kanal Adı', value: `\`${channelName}\``, inline: true },
      { name: '👥 Kişi Limiti', value: `\`${limitText}\``, inline: true },
      { name: '🔓 Durum', value: '`Herkese Açık`', inline: true },
    )
    .setThumbnail(owner.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: 'TFG Ses Sistemi • Kanal sadece sana görünür' })
    .setTimestamp();

  // Satır 1: ODA İSMİ | ODA LİMİTİ | GİZLİLİK | BEKLEME ODASI | SOHBET
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('vc_rename')
      .setLabel('ODA İSMİ')
      .setEmoji('📢')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_limit')
      .setLabel('ODA LİMİTİ')
      .setEmoji('👥')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_privacy')
      .setLabel('GİZLİLİK')
      .setEmoji('🛡️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_waitroom')
      .setLabel('BEKLEME ODASI')
      .setEmoji('⏰')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_chat')
      .setLabel('SOHBET')
      .setEmoji('💬')
      .setStyle(ButtonStyle.Secondary),
  );

  // Satır 2: GÜVENİLİR | GÜVENSİZ | DAVET | SESTEN AT | BÖLGE
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('vc_trust')
      .setLabel('GÜVENİLİR')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_untrust')
      .setLabel('GÜVENSİZ')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_invite')
      .setLabel('DAVET')
      .setEmoji('📨')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_mute')
      .setLabel('SESTEN AT')
      .setEmoji('🔇')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_region')
      .setLabel('BÖLGE')
      .setEmoji('🌐')
      .setStyle(ButtonStyle.Secondary),
  );

  // Satır 3: ENGELLE | ENGELİ KALDIR | SAHİPLEN | ODAYI DEVRET | SİL
  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('vc_ban')
      .setLabel('ENGELLE')
      .setEmoji('🚫')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_unban')
      .setLabel('ENGELİ KALDIR')
      .setEmoji('✔️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_claim')
      .setLabel('SAHİPLEN')
      .setEmoji('👑')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_transfer')
      .setLabel('ODAYI DEVRET')
      .setEmoji('🔀')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('vc_delete')
      .setLabel('SİL')
      .setEmoji('🗑️')
      .setStyle(ButtonStyle.Danger),
  );

  return { embed, components: [row1, row2, row3] };
}

module.exports = { buildPanel };
