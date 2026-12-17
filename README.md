# 獵魔村物語｜原創復刻專案

以《獵魔村物語（Evil Hunter Tycoon）》公開遊戲說明與玩家攻略為參考，使用原創程式與程序化繪製，重建村莊經營、獵人生活與狩獵養成。此專案為非官方粉絲復刻，不使用原作受著作權保護的遊戲素材。

## 本機執行
使用支援 ES Modules 的現代瀏覽器開啟專案。建議在專案目錄啟動靜態伺服器（例如 `python -m http.server 8000`），再瀏覽 `http://localhost:8000`。

## 目前功能
- Canvas 等角地圖、村莊建築、獵人與魔物。
- 五種職業、獵人需求、自主狩獵、資源掉落與區域解鎖。
- 建築建造升級、村莊生產、銀行與增益設施。
- 裝備配方、穿戴、職業技能、獵人指令。
- 三種遠征首領戰、隊伍限制與獎勵。
- 本機存檔與最多八小時離線模擬。

## 開發狀態
這是持續開發中的可玩原型，數值與部分系統仍屬復刻假設，尚未宣稱與原作完全一致。CI 使用 Node.js 執行遊戲邏輯測試與語法檢查。


## Hunter progression stat integration

Class skill-tree and reforged equipment bonuses are applied to the live simulation rather than shown as cosmetic values:
- Health nodes and health affixes raise effective maximum HP used by retreat checks, healing, and village recovery.
- Defense skill and equipment bonuses reduce incoming monster damage.
- Weapon and class attack bonuses also affect class secondary attacks such as the wizard's arcane chain.
- Loot bonuses affect regional drop chances, while energy efficiency from skills and affixes reduces ongoing energy consumption.
- Hunter roster displays effective HP, attack, and defense values.
- Existing saves keep their base progression stats; effective bonuses are calculated from learned skills and equipped affixes.
