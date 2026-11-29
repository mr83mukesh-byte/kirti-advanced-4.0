export const AUTOMOD_PROFILES = Object.freeze({
  'invite-links': Object.freeze({ key: 'invite-links', label: "Discord invite links", pattern: new RegExp("(?:https?:\\/\\/)?(?:www\\.)?(?:discord\\.gg|discord(?:app)?\\.com\\/invite)\\/[\\w-]+", "i") }),
  'external-links': Object.freeze({ key: 'external-links', label: "External links", pattern: new RegExp("https?:\\/\\/[^\\s]+", "i") }),
  'mass-mentions': Object.freeze({ key: 'mass-mentions', label: "Mass mentions", pattern: new RegExp("(?:@everyone|@here)", "i") }),
  'mention-bursts': Object.freeze({ key: 'mention-bursts', label: "Mention bursts", pattern: new RegExp("(?:<@!?\\d{17,20}>[\\s,]*){6,}", "") }),
  'excessive-caps': Object.freeze({ key: 'excessive-caps', label: "Excessive uppercase text", pattern: null }),
  'repeated-characters': Object.freeze({ key: 'repeated-characters', label: "Repeated character floods", pattern: new RegExp("(.)\\1{11,}", "i") }),
  'repeated-punctuation': Object.freeze({ key: 'repeated-punctuation', label: "Repeated punctuation floods", pattern: new RegExp("[!?.,_*~-]{12,}", "") }),
  'zalgo-text': Object.freeze({ key: 'zalgo-text', label: "Zalgo combining marks", pattern: new RegExp("[\\u0300-\\u036f]{6,}", "") }),
  'zero-width-flood': Object.freeze({ key: 'zero-width-flood', label: "Zero-width character floods", pattern: new RegExp("[\\u200b\\u200c\\u200d]{5,}", "") }),
  'shortened-links': Object.freeze({ key: 'shortened-links', label: "Known URL shorteners", pattern: new RegExp("https?:\\/\\/(?:bit\\.ly|tinyurl\\.com|t\\.co|goo\\.gl|ow\\.ly|is\\.gd|cutt\\.ly)\\/", "i") }),
  'ip-address-links': Object.freeze({ key: 'ip-address-links', label: "Raw IP address links", pattern: new RegExp("https?:\\/\\/(?:\\d{1,3}\\.){3}\\d{1,3}", "i") }),
  'punycode-links': Object.freeze({ key: 'punycode-links', label: "Punycode domains", pattern: new RegExp("https?:\\/\\/[^\\s]*xn--[^\\s]*", "i") }),
  'credential-links': Object.freeze({ key: 'credential-links', label: "Credential-themed links", pattern: new RegExp("https?:\\/\\/[^\\s]*(?:login|verify|password|credential)[^\\s]*", "i") }),
  'nitro-scam-phrases': Object.freeze({ key: 'nitro-scam-phrases', label: "Nitro scam phrases", pattern: new RegExp("\\b(?:free|claim|gift)\\s+(?:discord\\s+)?nitro\\b", "i") }),
  'password-requests': Object.freeze({ key: 'password-requests', label: "Password solicitation", pattern: new RegExp("\\b(?:send|share|give)\\s+(?:me\\s+)?your\\s+password\\b", "i") }),
  'token-requests': Object.freeze({ key: 'token-requests', label: "Discord token solicitation", pattern: new RegExp("\\b(?:send|share|paste)\\s+(?:your\\s+)?(?:discord\\s+)?token\\b", "i") }),
  'executable-links': Object.freeze({ key: 'executable-links', label: "Executable file links", pattern: new RegExp("https?:\\/\\/[^\\s]+\\.(?:exe|scr|bat|cmd|ps1|vbs|msi)(?:\\?[^\\s]*)?$", "i") }),
  'emoji-flood': Object.freeze({ key: 'emoji-flood', label: "Emoji floods", pattern: null }),
  'attachment-flood': Object.freeze({ key: 'attachment-flood', label: "Attachment floods", pattern: null }),
  'duplicate-messages': Object.freeze({ key: 'duplicate-messages', label: "Duplicate message bursts", pattern: null }),
  'newline-flood': Object.freeze({ key: 'newline-flood', label: "Excessive line breaks", pattern: new RegExp("\\n{12,}", "") }),
  'spoiler-flood': Object.freeze({ key: 'spoiler-flood', label: "Spoiler tag floods", pattern: new RegExp("(?:\\|\\|[\\s\\S]{1,40}\\|\\|[\\s]*){8,}", "") }),
  'quote-flood': Object.freeze({ key: 'quote-flood', label: "Block quote floods", pattern: new RegExp("(?:^>\\s?.*$\\n?){10,}", "m") }),
  'hashtag-flood': Object.freeze({ key: 'hashtag-flood', label: "Hashtag floods", pattern: new RegExp("(?:#[\\p{L}\\p{N}_]+\\s*){10,}", "u") }),
  'currency-symbol-flood': Object.freeze({ key: 'currency-symbol-flood', label: "Currency symbol floods", pattern: new RegExp("[$€£₹¥₿]{8,}", "") }),
  'bracket-flood': Object.freeze({ key: 'bracket-flood', label: "Bracket floods", pattern: new RegExp("[()[\\]{}<>]{24,}", "") }),
  'slash-flood': Object.freeze({ key: 'slash-flood', label: "Slash floods", pattern: new RegExp("[\\\\/]{20,}", "") }),
  'underscore-flood': Object.freeze({ key: 'underscore-flood', label: "Underscore floods", pattern: new RegExp("_{20,}", "") }),
  'asterisk-flood': Object.freeze({ key: 'asterisk-flood', label: "Asterisk floods", pattern: new RegExp("\\*{20,}", "") }),
  'tilde-flood': Object.freeze({ key: 'tilde-flood', label: "Tilde floods", pattern: new RegExp("~{15,}", "") }),
  'equals-flood': Object.freeze({ key: 'equals-flood', label: "Equals floods", pattern: new RegExp("={20,}", "") }),
  'dash-flood': Object.freeze({ key: 'dash-flood', label: "Dash floods", pattern: new RegExp("-{30,}", "") }),
  'dot-flood': Object.freeze({ key: 'dot-flood', label: "Dot floods", pattern: new RegExp("\\.{15,}", "") }),
  'refund-phishing': Object.freeze({ key: 'refund-phishing', label: "Refund phishing links", pattern: new RegExp("\\brefund\\b.*https?:\\/\\/", "i") }),
  'prize-phishing': Object.freeze({ key: 'prize-phishing', label: "Prize claim phishing links", pattern: new RegExp("\\b(?:winner|prize)\\b.*https?:\\/\\/", "i") }),
  'job-phishing': Object.freeze({ key: 'job-phishing', label: "Job offer phishing links", pattern: new RegExp("\\b(?:job|hiring|salary)\\b.*https?:\\/\\/", "i") }),
  'vote-phishing': Object.freeze({ key: 'vote-phishing', label: "Vote-for-me phishing links", pattern: new RegExp("\\bvote\\s+for\\s+me\\b.*https?:\\/\\/", "i") }),
  'password-reset-phishing': Object.freeze({ key: 'password-reset-phishing', label: "Password reset phishing", pattern: new RegExp("\\bpassword\\s+reset\\b.*https?:\\/\\/", "i") }),
  'two-factor-code-requests': Object.freeze({ key: 'two-factor-code-requests', label: "Two-factor code solicitation", pattern: new RegExp("\\b(?:2fa|authenticator)\\s+code\\b", "i") }),
  'mention-link-combos': Object.freeze({ key: 'mention-link-combos', label: "Mentions combined with links", pattern: new RegExp("(?:<@!?\\d{17,20}>|@everyone|@here).{0,120}https?:\\/\\/", "i") }),
  'fake-support-claims': Object.freeze({ key: 'fake-support-claims', label: "Fake support team claims", pattern: new RegExp("\\b(?:discord|staff)\\s+support\\s+(?:team|agent)\\b", "i") }),
  'fake-security-alerts': Object.freeze({ key: 'fake-security-alerts', label: "Fake security alert links", pattern: new RegExp("\\bsecurity\\s+alert\\b.*https?:\\/\\/", "i") }),
  'report-form-phishing': Object.freeze({ key: 'report-form-phishing', label: "Report form phishing links", pattern: new RegExp("\\b(?:report|complaint)\\s+form\\b.*https?:\\/\\/", "i") }),
  'ban-appeal-phishing': Object.freeze({ key: 'ban-appeal-phishing', label: "Ban appeal phishing links", pattern: new RegExp("\\bban\\s+appeal\\b.*https?:\\/\\/", "i") }),
  'giveaway-credential-bait': Object.freeze({ key: 'giveaway-credential-bait', label: "Giveaway credential collection", pattern: new RegExp("\\bgiveaway\\b.*\\b(?:password|token|login)\\b", "i") }),
  'wallet-connect-bait': Object.freeze({ key: 'wallet-connect-bait', label: "Wallet connection bait", pattern: new RegExp("\\bconnect\\s+(?:your\\s+)?wallet\\b", "i") }),
  'airdrop-claim-bait': Object.freeze({ key: 'airdrop-claim-bait', label: "Airdrop claim bait", pattern: new RegExp("\\bclaim\\s+(?:your\\s+)?(?:crypto\\s+)?airdrop\\b", "i") }),
  'crypto-doubling-bait': Object.freeze({ key: 'crypto-doubling-bait', label: "Crypto doubling promises", pattern: new RegExp("\\b(?:double|2x)\\s+(?:your\\s+)?(?:bitcoin|btc|ethereum|eth|crypto)\\b", "i") }),
  'guaranteed-profit-bait': Object.freeze({ key: 'guaranteed-profit-bait', label: "Guaranteed profit claims", pattern: new RegExp("\\bguaranteed\\s+(?:profit|returns?)\\b", "i") }),
  'urgent-payment-bait': Object.freeze({ key: 'urgent-payment-bait', label: "Urgent payment link bait", pattern: new RegExp("\\b(?:urgent|immediately)\\b.{0,60}\\b(?:pay|payment|transfer)\\b.*https?:\\/\\/", "i") }),
  'fake-game-currency': Object.freeze({ key: 'fake-game-currency', label: "Fake free game currency offers", pattern: new RegExp("\\bfree\\s+(?:v-?bucks|minecoins|gems|coins)\\b", "i") }),
  'fake-robux-offers': Object.freeze({ key: 'fake-robux-offers', label: "Fake free Robux offers", pattern: new RegExp("\\bfree\\s+robux\\b", "i") }),
  'fake-partner-claims': Object.freeze({ key: 'fake-partner-claims', label: "Fake Discord partner claims", pattern: new RegExp("\\bdiscord\\s+partner\\s+(?:verification|claim)\\b", "i") }),
  'fake-nitro-support': Object.freeze({ key: 'fake-nitro-support', label: "Nitro support impersonation", pattern: new RegExp("\\b(?:nitro|billing)\\s+(?:support|staff)\\b", "i") }),
  'fake-staff-application': Object.freeze({ key: 'fake-staff-application', label: "Staff application phishing", pattern: new RegExp("\\bstaff\\s+application\\b.*https?:\\/\\/", "i") }),
  'fake-server-advertising': Object.freeze({ key: 'fake-server-advertising', label: "External server advertising", pattern: new RegExp("\\bjoin\\s+(?:my|our)\\s+(?:discord\\s+)?server\\b.*(?:discord\\.gg|discordapp\\.com\\/invite)", "i") }),
  'invite-reward-bait': Object.freeze({ key: 'invite-reward-bait', label: "Invite reward bait", pattern: new RegExp("\\b(?:join|invite)\\b.{0,60}\\b(?:get|win|claim)\\b.{0,40}\\b(?:nitro|reward|gift)\\b", "i") }),
  'qr-login-bait': Object.freeze({ key: 'qr-login-bait', label: "QR login bait", pattern: new RegExp("\\bscan\\s+(?:this\\s+)?qr\\s+(?:code\\s+)?to\\s+(?:login|verify|claim)\\b", "i") }),
  'unsolicited-support-dm': Object.freeze({ key: 'unsolicited-support-dm', label: "Unsolicited support DM bait", pattern: new RegExp("\\b(?:check|open)\\s+your\\s+dm\\s+for\\s+support\\b", "i") }),
  'suspicious-wallet-links': Object.freeze({ key: 'suspicious-wallet-links', label: "Wallet-related links", pattern: new RegExp("https?:\\/\\/[^\\s]*(?:wallet|connect-wallet|web3)[^\\s]*", "i") }),
});
const duplicateWindow = new Map();
export function detectAutomodProfile(key, message) {
  const content = String(message.content ?? '');
  const profile = AUTOMOD_PROFILES[key];
  if (!profile) return false;
  if (key === 'excessive-caps') return content.length >= 25 && (content.match(/[A-Z]/g) ?? []).length / Math.max(1, (content.match(/[A-Za-z]/g) ?? []).length) >= 0.85;
  if (key === 'emoji-flood') return (content.match(/\p{Extended_Pictographic}/gu) ?? []).length >= 15;
  if (key === 'attachment-flood') return (message.attachments?.size ?? 0) >= 6;
  if (key === 'duplicate-messages') { const id=message.guild.id+':'+message.author.id; const now=Date.now(); const old=duplicateWindow.get(id); duplicateWindow.set(id,{content,now}); for(const [k,v] of duplicateWindow) if(now-v.now>12000) duplicateWindow.delete(k); return Boolean(old && old.content===content && now-old.now<12000); }
  profile.pattern.lastIndex=0;
  return profile.pattern ? profile.pattern.test(content) : false;
}
