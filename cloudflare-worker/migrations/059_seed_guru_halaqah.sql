-- MIGRASI 059: seed pemetaan guru tahfizh <-> halaqah (auto + varian ejaan).
-- Dibangkitkan 2026-10-15 dari data D1 live, diverifikasi id grup & id staf.
-- disahkan_oleh = catatan delegasi: Kabid Tahfizh menulis "ya, lanjutkan saja" di chat 2026-10-15.
-- Tidak termasuk: 4 UPDATE role guru_tahfidz (masih menunggu keputusan) dan grup yang gurunya tidak dikenal.

INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_011', '-OxfaCEXJwOefThddxnH', 'SMPITA', 'auto_exact', 'aktif', 'tamrin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_012', 'SM HQI-006', 'SMPITA', 'auto_exact', 'aktif', 'dzaky akmal', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmN', 'g_00h8kb8v', 'SDITA', 'auto_exact', 'aktif', 'shelamita apriza', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q6', 'g_052ukr9v', 'SDITA', 'auto_exact', 'aktif', 'miranda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_020', 'g_079wne0y', 'SMAITA', 'auto_exact', 'aktif', 'sugeng purnomo', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_012', 'g_07x2e0ni', 'SMPITA', 'auto_exact', 'aktif', 'dzaky akmal', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q7', 'g_07z3w86s', 'SDITA', 'auto_exact', 'aktif', 'muhammad nazori', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmS', 'g_09neshfj', 'SDITA', 'auto_exact', 'aktif', 'tatik', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmW', 'g_0fbtz6kp', 'SDITA', 'auto_exact', 'aktif', 'wahito', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q-', 'g_0h9959ot', 'SDITA', 'auto_exact', 'aktif', 'fadhlil ikram elhafizh', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('3mc6AIwcQxNaUqTYCRWMJZz3RSA3', 'g_0kwpspu2', 'SMAITA', 'auto_exact', 'aktif', 'bagas adly nugraha', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OzzBHjvV5Istf5sBiJw', 'g_0tu4u0tk', 'SDITA', 'auto_exact', 'aktif', 'elisa refia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('ustadzah_010', 'g_0vth8vzx', 'SMPITA', 'auto_exact', 'aktif', 'desi maulina', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Oyse71lB_5irF5fg6we', 'g_0wfdg0pl', 'SDITA', 'auto_exact', 'aktif', 'rahayu', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsU3mu1gUq-ZXDwQba', 'g_14ynq7yw', 'SMAITA', 'auto_exact', 'aktif', 'kirana ramadhanty', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QE', 'g_178ci23j', 'SDITA', 'auto_exact', 'aktif', 'praninda putri elmawan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q-', 'g_183fm7bs', 'SDITA', 'auto_exact', 'aktif', 'fadhlil ikram elhafizh', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_020', 'g_19067d9k', 'SMAITA', 'auto_exact', 'aktif', 'sugeng purnomo', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxcHLnWBpVNi4E30IXS', 'g_1bagcd23', 'SMPITA', 'auto_exact', 'aktif', 'rendi', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Oyse71lB_5irF5fg6we', 'g_1emqewtf', 'SDITA', 'auto_exact', 'aktif', 'rahayu', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmJ', 'g_1eucb6y7', 'SDITA', 'auto_exact', 'aktif', 'romadhona', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q6', 'g_1eyvxlug', 'SDITA', 'auto_exact', 'aktif', 'miranda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_011', 'g_1hz4oup7', 'SMPITA', 'auto_exact', 'aktif', 'tamrin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmK', 'g_1l0euf4w', 'SDITA', 'auto_exact', 'aktif', 'sapitri', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QB', 'g_1ols4tlo', 'SDITA', 'auto_exact', 'aktif', 'nurhayati hasibuan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QE', 'g_1q6p4rwr', 'SDITA', 'auto_exact', 'aktif', 'praninda putri elmawan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OzzBHjvV5Istf5sBiJw', 'g_1qprf8cg', 'SDITA', 'auto_exact', 'aktif', 'elisa refia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_010', 'g_1sfy0qbd', 'SMPITA', 'auto_exact', 'aktif', 'mahmudin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('ustadzah_010', 'g_1t1xc619', 'SMPITA', 'auto_exact', 'aktif', 'desi maulina', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q-', 'g_1v8jzdzd', 'SDITA', 'auto_exact', 'aktif', 'fadhlil ikram elhafizh', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lf', 'g_1xtr9urt', 'SDITA', 'auto_exact', 'aktif', 'annisa novia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q-', 'g_20f0nhzn', 'SDITA', 'auto_exact', 'aktif', 'fadhlil ikram elhafizh', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWR', 'g_240a7k28', 'SDITA', 'auto_exact', 'aktif', 'basrial', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Oyse71lB_5irF5fg6we', 'g_28aqwx4o', 'SDITA', 'auto_exact', 'aktif', 'rahayu', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_013', 'g_2g9kr70d', 'MTA', 'auto_exact', 'aktif', 'alim aswari', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OwsFmnlHWwLKP-_wHSB', 'g_2grvve3p', 'SMPITA', 'auto_exact', 'aktif', 'baginda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q7', 'g_2wucuies', 'SDITA', 'auto_exact', 'aktif', 'muhammad nazori', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmZ', 'g_2y4wvrtr', 'SDITA', 'auto_exact', 'aktif', 'yusiana', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QA', 'g_2z8qiqth', 'SDITA', 'auto_exact', 'aktif', 'nur kholis', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmJ', 'g_312sde6q', 'SDITA', 'auto_exact', 'aktif', 'romadhona', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QE', 'g_32rl72ua', 'SDITA', 'auto_exact', 'aktif', 'praninda putri elmawan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lg', 'g_336pv1zp', 'SDITA', 'auto_exact', 'aktif', 'annur rahmah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmZ', 'g_33tmy2lv', 'SDITA', 'auto_exact', 'aktif', 'yusiana', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lg', 'g_35ic8zb9', 'SDITA', 'auto_exact', 'aktif', 'annur rahmah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q6', 'g_38r6qxo2', 'SDITA', 'auto_exact', 'aktif', 'miranda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmW', 'g_3a7an1me', 'SDITA', 'auto_exact', 'aktif', 'wahito', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmJ', 'g_3aelfwqb', 'SDITA', 'auto_exact', 'aktif', 'romadhona', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OzzBHjvV5Istf5sBiJw', 'g_3amczim6', 'SDITA', 'auto_exact', 'aktif', 'elisa refia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QB', 'g_3hb32ihq', 'SDITA', 'auto_exact', 'aktif', 'nurhayati hasibuan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmM', 'g_3i80pcd2', 'SDITA', 'auto_exact', 'aktif', 'sheira rizki', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QB', 'g_3i81x7iu', 'SDITA', 'auto_exact', 'aktif', 'nurhayati hasibuan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_020', 'g_3jq4c4hs', 'SMAITA', 'auto_exact', 'aktif', 'sugeng purnomo', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsU3mu1gUq-ZXDwQba', 'g_3yb5046p', 'SMPITA', 'auto_exact', 'aktif', 'kirana ramadhanty', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_010', 'g_3yy06d2j', 'SMPITA', 'auto_exact', 'aktif', 'mahmudin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lf', 'g_40x7geq3', 'SDITA', 'auto_exact', 'aktif', 'annisa novia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q6', 'g_46xfenpf', 'SMPITA', 'auto_exact', 'aktif', 'miranda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OwsFmnlHWwLKP-_wHSB', 'g_48nl8d34', 'SMPITA', 'auto_exact', 'aktif', 'baginda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWW', 'g_4dj98gkv', 'SDITA', 'auto_exact', 'aktif', 'dila astriani sari', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QG', 'g_4q0xgp4v', 'SDITA', 'auto_exact', 'aktif', 'rahma kemala putri', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmK', 'g_4rep8l72', 'SDITA', 'auto_exact', 'aktif', 'sapitri', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QE', 'g_4xfdxmae', 'SDITA', 'auto_exact', 'aktif', 'praninda putri elmawan', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ov_8vQRkGU9JtjsILOt', 'g_539my78d', 'SDITA', 'auto_exact', 'aktif', 'muzalifah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OwsFmnlHWwLKP-_wHSB', 'g_55kccytr', 'SMPITA', 'auto_exact', 'aktif', 'baginda', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OysdkDcg9dba2xcDN-Z', 'g_573cp3ap', 'SDITA', 'auto_exact', 'aktif', 'dasni faza nurlisya', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ov_8vQRkGU9JtjsILOt', 'g_5ec44g7m', 'SDITA', 'auto_exact', 'aktif', 'muzalifah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWW', 'g_5rx2k83m', 'SDITA', 'auto_exact', 'aktif', 'dila astriani sari', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxcHLnWBpVNi4E30IXS', 'g_5sndb7kh', 'SMPITA', 'auto_exact', 'aktif', 'rendi', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ov_8vQRkGU9JtjsILOt', 'g_5st2ze5m', 'SDITA', 'auto_exact', 'aktif', 'muzalifah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lg', 'g_632996um', 'SDITA', 'auto_exact', 'aktif', 'annur rahmah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QG', 'g_63ihok70', 'SDITA', 'auto_exact', 'aktif', 'rahma kemala putri', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxcHLnWBpVNi4E30IXS', 'g_65xm77l8', 'SMPITA', 'auto_exact', 'aktif', 'rendi', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmN', 'g_685hvggx', 'SDITA', 'auto_exact', 'aktif', 'shelamita apriza', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmM', 'g_6gyg25wv', 'SDITA', 'auto_exact', 'aktif', 'sheira rizki', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('ustadzah_010', 'g_6j13crlx', 'SMPITA', 'auto_exact', 'aktif', 'desi maulina', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxcHLnWBpVNi4E30IXS', 'g_73xntrqd', 'SMPITA', 'auto_exact', 'aktif', 'rendi', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lg', 'g_74cf3erq', 'SDITA', 'auto_exact', 'aktif', 'annur rahmah', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsU3mu1gUq-ZXDwQba', 'g_7tj2stva', 'SMPITA', 'auto_exact', 'aktif', 'kirana ramadhanty', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWR', 'g_856m8g8s', 'SDITA', 'auto_exact', 'aktif', 'basrial', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q-', 'g_8erg84xk', 'SDITA', 'auto_exact', 'aktif', 'fadhlil ikram elhafizh', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QG', 'g_8huarjj4', 'SDITA', 'auto_exact', 'aktif', 'rahma kemala putri', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmS', 'g_8tzl5rfu', 'SDITA', 'auto_exact', 'aktif', 'tatik', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QA', 'g_9ep682ag', 'SDITA', 'auto_exact', 'aktif', 'nur kholis', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_011', 'g_av0ysun2', 'SMPITA', 'auto_exact', 'aktif', 'tamrin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4QA', 'g_bskcznzp', 'SDITA', 'auto_exact', 'aktif', 'nur kholis', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmS', 'g_c117yb4u', 'SDITA', 'auto_exact', 'aktif', 'tatik', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmN', 'g_d4epm1ed', 'SDITA', 'auto_exact', 'aktif', 'shelamita apriza', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtNF1pwP8Hm3_Lf', 'g_d6yi327r', 'SDITA', 'auto_exact', 'aktif', 'annisa novia', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtPFBxlQxEsr4Q7', 'g_d8d6u7k5', 'SDITA', 'auto_exact', 'aktif', 'muhammad nazori', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWR', 'g_fc7z8ylc', 'SDITA', 'auto_exact', 'aktif', 'basrial', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWW', 'g_gai8iof1', 'SDITA', 'auto_exact', 'aktif', 'dila astriani sari', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtOV8pr1zSzWDWW', 'g_gtj6mkr4', 'SDITA', 'auto_exact', 'aktif', 'dila astriani sari', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OysdkDcg9dba2xcDN-Z', 'g_gwp5ah9e', 'SDITA', 'auto_exact', 'aktif', 'dasni faza nurlisya', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmZ', 'g_jf89ueie', 'SDITA', 'auto_exact', 'aktif', 'yusiana', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OviMmtQe8fGHz609EmW', 'g_klomee9e', 'SDITA', 'auto_exact', 'aktif', 'wahito', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_010', 'g_sxafkoe61', 'SMPITA', 'auto_exact', 'aktif', 'mahmudin', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ox0zQJX6P6Ku3YObOpi', 'g_06tvnv5z', 'SMAITA', 'keputusan_kabid', 'aktif', 'ahmad ibnu abbas', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqiRvJ0pxDxfygWq7N8', 'g_0p8x9iv2', 'MTA', 'keputusan_kabid', 'aktif', 'harziki', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsPzrmrWJwVsGp9v4H', 'g_0pc3o4uc', 'SMPITA', 'typo_sah', 'aktif', 'naysha', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_005', 'g_111ny2cb', 'SMPITA', 'keputusan_kabid', 'aktif', 'riko', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxjwGfL6RujwVGm3mmp', 'g_11gpqund', 'SMPITA', 'typo_sah', 'aktif', 'hasna', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ozf3CxqhImj9t_WMrSR', 'g_1388y123', 'SDITA', 'typo_sah', 'aktif', 'senandung rinai', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_015', 'g_146f2qmb', 'MTA', 'keputusan_kabid', 'aktif', 'naufal hudiya', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ozf3CxqhImj9t_WMrSR', 'g_1c89gxjh', 'SDITA', 'typo_sah', 'aktif', 'senandung rinai', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-Ozf3CxqhImj9t_WMrSR', 'g_1ia91y9e', 'SDITA', 'typo_sah', 'aktif', 'senandung rinai', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsPzrmrWJwVsGp9v4H', 'g_1nnljc5g', 'SMPITA', 'typo_sah', 'aktif', 'naysha', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OxjwGfL6RujwVGm3mmp', 'g_1wyxgkku', 'SMPITA', 'typo_sah', 'aktif', 'hasna', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('-OqsPzrmrWJwVsGp9v4H', 'g_3gkj0rx0', 'SMPITA', 'typo_sah', 'aktif', 'naysha', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_015', 'g_enqesuxt', 'SMAITA', 'keputusan_kabid', 'aktif', 'naufal hudiya', 'delegasi-kabid-2026-10-15');
INSERT OR IGNORE INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh)
 VALUES ('guru_015', 'g_zoar7j17', 'SMPITA', 'keputusan_kabid', 'aktif', 'naufal hudiya', 'delegasi-kabid-2026-10-15');

-- Alias nama (supaya agregasi membaca orang, bukan teks mentah):
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tamrin', 'guru_011', 'tamrin', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dzaky akmal', 'guru_012', 'dzaky akmal', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('shelamita apriza', '-OviMmtQe8fGHz609EmN', 'shelamita apriza', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('miranda', '-OviMmtPFBxlQxEsr4Q6', 'miranda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sugeng purnomo', 'guru_020', 'sugeng purnomo', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dzaky akmal', 'guru_012', 'dzaky akmal', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muhammad nazori', '-OviMmtPFBxlQxEsr4Q7', 'muhammad nazori', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tatik', '-OviMmtQe8fGHz609EmS', 'tatik', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('wahito', '-OviMmtQe8fGHz609EmW', 'wahito', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('fadhlil ikram elhafizh', '-OviMmtPFBxlQxEsr4Q-', 'fadhlil ikram elhafizh', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('bagas adly nugraha', '3mc6AIwcQxNaUqTYCRWMJZz3RSA3', 'bagas adly nugraha', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('elisa refia', '-OzzBHjvV5Istf5sBiJw', 'elisa refia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('desi maulina', 'ustadzah_010', 'desi maulina', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahayu', '-Oyse71lB_5irF5fg6we', 'rahayu', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('kirana ramadhanty', '-OqsU3mu1gUq-ZXDwQba', 'kirana ramadhanty', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('praninda putri elmawan', '-OviMmtPFBxlQxEsr4QE', 'praninda putri elmawan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('fadhlil ikram elhafizh', '-OviMmtPFBxlQxEsr4Q-', 'fadhlil ikram elhafizh', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sugeng purnomo', 'guru_020', 'sugeng purnomo', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rendi', '-OxcHLnWBpVNi4E30IXS', 'rendi', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahayu', '-Oyse71lB_5irF5fg6we', 'rahayu', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('romadhona', '-OviMmtQe8fGHz609EmJ', 'romadhona', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('miranda', '-OviMmtPFBxlQxEsr4Q6', 'miranda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tamrin', 'guru_011', 'tamrin', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sapitri', '-OviMmtQe8fGHz609EmK', 'sapitri', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nurhayati hasibuan', '-OviMmtPFBxlQxEsr4QB', 'nurhayati hasibuan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('praninda putri elmawan', '-OviMmtPFBxlQxEsr4QE', 'praninda putri elmawan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('elisa refia', '-OzzBHjvV5Istf5sBiJw', 'elisa refia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('mahmudin', 'guru_010', 'mahmudin', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('desi maulina', 'ustadzah_010', 'desi maulina', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('fadhlil ikram elhafizh', '-OviMmtPFBxlQxEsr4Q-', 'fadhlil ikram elhafizh', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annisa novia', '-OviMmtNF1pwP8Hm3_Lf', 'annisa novia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('fadhlil ikram elhafizh', '-OviMmtPFBxlQxEsr4Q-', 'fadhlil ikram elhafizh', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('basrial', '-OviMmtOV8pr1zSzWDWR', 'basrial', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahayu', '-Oyse71lB_5irF5fg6we', 'rahayu', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('alim aswari', 'guru_013', 'alim aswari', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('baginda', '-OwsFmnlHWwLKP-_wHSB', 'baginda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muhammad nazori', '-OviMmtPFBxlQxEsr4Q7', 'muhammad nazori', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('yusiana', '-OviMmtQe8fGHz609EmZ', 'yusiana', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nur kholis', '-OviMmtPFBxlQxEsr4QA', 'nur kholis', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('romadhona', '-OviMmtQe8fGHz609EmJ', 'romadhona', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('praninda putri elmawan', '-OviMmtPFBxlQxEsr4QE', 'praninda putri elmawan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annur rahmah', '-OviMmtNF1pwP8Hm3_Lg', 'annur rahmah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('yusiana', '-OviMmtQe8fGHz609EmZ', 'yusiana', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annur rahmah', '-OviMmtNF1pwP8Hm3_Lg', 'annur rahmah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('miranda', '-OviMmtPFBxlQxEsr4Q6', 'miranda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('wahito', '-OviMmtQe8fGHz609EmW', 'wahito', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('romadhona', '-OviMmtQe8fGHz609EmJ', 'romadhona', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('elisa refia', '-OzzBHjvV5Istf5sBiJw', 'elisa refia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nurhayati hasibuan', '-OviMmtPFBxlQxEsr4QB', 'nurhayati hasibuan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sheira rizki', '-OviMmtQe8fGHz609EmM', 'sheira rizki', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nurhayati hasibuan', '-OviMmtPFBxlQxEsr4QB', 'nurhayati hasibuan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sugeng purnomo', 'guru_020', 'sugeng purnomo', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('kirana ramadhanty', '-OqsU3mu1gUq-ZXDwQba', 'kirana ramadhanty', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('mahmudin', 'guru_010', 'mahmudin', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annisa novia', '-OviMmtNF1pwP8Hm3_Lf', 'annisa novia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('miranda', '-OviMmtPFBxlQxEsr4Q6', 'miranda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('baginda', '-OwsFmnlHWwLKP-_wHSB', 'baginda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dila astriani sari', '-OviMmtOV8pr1zSzWDWW', 'dila astriani sari', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahma kemala putri', '-OviMmtPFBxlQxEsr4QG', 'rahma kemala putri', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sapitri', '-OviMmtQe8fGHz609EmK', 'sapitri', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('praninda putri elmawan', '-OviMmtPFBxlQxEsr4QE', 'praninda putri elmawan', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muzalifah', '-Ov_8vQRkGU9JtjsILOt', 'muzalifah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('baginda', '-OwsFmnlHWwLKP-_wHSB', 'baginda', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dasni faza nurlisya', '-OysdkDcg9dba2xcDN-Z', 'dasni faza nurlisya', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muzalifah', '-Ov_8vQRkGU9JtjsILOt', 'muzalifah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dila astriani sari', '-OviMmtOV8pr1zSzWDWW', 'dila astriani sari', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rendi', '-OxcHLnWBpVNi4E30IXS', 'rendi', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muzalifah', '-Ov_8vQRkGU9JtjsILOt', 'muzalifah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annur rahmah', '-OviMmtNF1pwP8Hm3_Lg', 'annur rahmah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahma kemala putri', '-OviMmtPFBxlQxEsr4QG', 'rahma kemala putri', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rendi', '-OxcHLnWBpVNi4E30IXS', 'rendi', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('shelamita apriza', '-OviMmtQe8fGHz609EmN', 'shelamita apriza', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('sheira rizki', '-OviMmtQe8fGHz609EmM', 'sheira rizki', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('desi maulina', 'ustadzah_010', 'desi maulina', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rendi', '-OxcHLnWBpVNi4E30IXS', 'rendi', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annur rahmah', '-OviMmtNF1pwP8Hm3_Lg', 'annur rahmah', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('kirana ramadhanty', '-OqsU3mu1gUq-ZXDwQba', 'kirana ramadhanty', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('basrial', '-OviMmtOV8pr1zSzWDWR', 'basrial', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('fadhlil ikram elhafizh', '-OviMmtPFBxlQxEsr4Q-', 'fadhlil ikram elhafizh', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('rahma kemala putri', '-OviMmtPFBxlQxEsr4QG', 'rahma kemala putri', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tatik', '-OviMmtQe8fGHz609EmS', 'tatik', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nur kholis', '-OviMmtPFBxlQxEsr4QA', 'nur kholis', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tamrin', 'guru_011', 'tamrin', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('nur kholis', '-OviMmtPFBxlQxEsr4QA', 'nur kholis', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('tatik', '-OviMmtQe8fGHz609EmS', 'tatik', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('shelamita apriza', '-OviMmtQe8fGHz609EmN', 'shelamita apriza', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('annisa novia', '-OviMmtNF1pwP8Hm3_Lf', 'annisa novia', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('muhammad nazori', '-OviMmtPFBxlQxEsr4Q7', 'muhammad nazori', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('basrial', '-OviMmtOV8pr1zSzWDWR', 'basrial', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dila astriani sari', '-OviMmtOV8pr1zSzWDWW', 'dila astriani sari', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dila astriani sari', '-OviMmtOV8pr1zSzWDWW', 'dila astriani sari', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('dasni faza nurlisya', '-OysdkDcg9dba2xcDN-Z', 'dasni faza nurlisya', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('yusiana', '-OviMmtQe8fGHz609EmZ', 'yusiana', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('wahito', '-OviMmtQe8fGHz609EmW', 'wahito', 'auto_exact');
INSERT OR IGNORE INTO guru_nama_alias (alias_norm, staff_id, alias_teks, sumber) VALUES ('mahmudin', 'guru_010', 'mahmudin', 'auto_exact');

-- Ditolak (id tidak ditemukan): 0 baris
-- Alias ditolak: 0

-- Cek cepat:
-- SELECT sumber, COUNT(*) FROM guru_halaqah GROUP BY sumber;
