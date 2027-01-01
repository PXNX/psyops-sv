# Route map

Every page route in the app and the links between them, generated from the source
(`href` attributes, link template literals and redirect targets in route files and the
components they import). Dynamic segments keep their pattern (`[id]`); a link with a
runtime value such as `/state/{id}` is matched to the route it resolves to.

- **115 page routes**, **7 layouts**, **437 edges**.
- Solid arrows are links between pages; dashed arrows come from a layout (the app
  shell: rail, top bar, dock), so they are available on every page under it.
- Phones show five primary destinations plus the More navigation sheet; desktops show the grouped sidebar (icon rail on tablets) defined in `src/lib/config/sections.ts`.
- This map is a generated snapshot and may lag behind later route additions/moves; the source of truth is `src/routes/`.

```mermaid
flowchart TD
  subgraph s_about["about"]
    n0["/about"]
    n1["/about/licenses"]
    n2["/about/privacy"]
    n3["/about/support"]
    n4["/about/terms"]
  end
  subgraph s_admin["admin"]
    n5["/admin"]
    n6["/admin/broadcast"]
    n7["/admin/flags"]
    n8["/admin/giftcode"]
    n9["/admin/telemetry"]
    n10["/admin/users"]
  end
  subgraph s_armaments["armaments"]
    n11["/armaments"]
  end
  subgraph s_auth["auth"]
    n12["/auth/login"]
  end
  subgraph s_battle["battle"]
    n13["/battle/[id]"]
  end
  subgraph s_bloc["bloc"]
    n14["/bloc"]
    n15["/bloc/[id]"]
    n16["/bloc/[id]/history"]
    n17["/bloc/create"]
  end
  subgraph s_bonds["bonds"]
    n18["/bonds"]
  end
  subgraph s_changelog["changelog"]
    n19["/changelog"]
  end
  subgraph s_chat["chat"]
    n20["/chat"]
    n21["/chat/global"]
    n22["/chat/party"]
    n23["/chat/user/[id]"]
  end
  subgraph s_civic["civic"]
    n24["/civic"]
  end
  subgraph s_company["company"]
    n25["/company"]
    n26["/company/[id]"]
    n27["/company/create"]
  end
  subgraph s_docs["docs"]
    n28["/docs"]
    n29["/docs/[slug]"]
  end
  subgraph s_domains["domains"]
    n30["/domains"]
  end
  subgraph s_factory["factory"]
    n31["/factory/[id]"]
    n32["/factory/create"]
  end
  subgraph s_fallen["fallen"]
    n33["/fallen"]
  end
  subgraph s_giftcode["giftcode"]
    n34["/giftcode"]
  end
  subgraph s_inbox["inbox"]
    n35["/inbox"]
  end
  subgraph s_intel["intel"]
    n36["/intel"]
  end
  subgraph s_map["map"]
    n37["/map"]
  end
  subgraph s_market["market"]
    n38["/market"]
    n39["/market/[item]"]
  end
  subgraph s_moderation["moderation"]
    n40["/moderation"]
  end
  subgraph s_moderators["moderators"]
    n41["/moderators"]
    n42["/moderators/actions"]
    n43["/moderators/actions/[id]"]
    n44["/moderators/reports"]
    n45["/moderators/reports/[id]"]
  end
  subgraph s_my_moderation["my-moderation"]
    n46["/my-moderation"]
  end
  subgraph s_newspaper["newspaper"]
    n47["/newspaper"]
    n48["/newspaper/[id]"]
    n49["/newspaper/[id]/statistics"]
    n50["/newspaper/create"]
  end
  subgraph s_ops["ops"]
    n51["/ops"]
    n52["/ops/commando"]
    n53["/ops/network"]
  end
  subgraph s_party["party"]
    n54["/party"]
    n55["/party/[id]"]
    n56["/party/[id]/history"]
    n57["/party/[id]/member"]
    n58["/party/create"]
  end
  subgraph s_posts["posts"]
    n59["/posts"]
    n60["/posts/[id]"]
    n61["/posts/[id]/edit"]
    n62["/posts/new"]
    n63["/posts/subscribed"]
  end
  subgraph s_premium["premium"]
    n64["/premium"]
  end
  subgraph s_production["production"]
    n65["/production"]
  end
  subgraph s_region["region"]
    n66["/region"]
    n67["/region/[id]"]
    n68["/region/[id]/budget"]
    n69["/region/[id]/construction"]
    n70["/region/[id]/patronage"]
    n71["/region/[id]/population"]
  end
  subgraph s_root["root"]
    n72["/"]
  end
  subgraph s_seasons["seasons"]
    n73["/seasons"]
    n74["/seasons/[id]"]
  end
  subgraph s_settings["settings"]
    n75["/settings"]
  end
  subgraph s_state["state"]
    n76["/state"]
    n77["/state/[id]"]
    n78["/state/[id]/budget"]
    n79["/state/[id]/civilians"]
    n80["/state/[id]/construction"]
    n81["/state/[id]/debt"]
    n82["/state/[id]/economy"]
    n83["/state/[id]/election/[electionId]"]
    n84["/state/[id]/energy"]
    n85["/state/[id]/energyusage"]
    n86["/state/[id]/foreign-affairs"]
    n87["/state/[id]/history"]
    n88["/state/[id]/market"]
    n89["/state/[id]/ministry"]
    n90["/state/[id]/ministry/[ministry]"]
    n91["/state/[id]/parliament"]
    n92["/state/[id]/power"]
    n93["/state/[id]/proposal"]
    n94["/state/[id]/proposal/create"]
    n95["/state/[id]/region"]
    n96["/state/[id]/residents"]
    n97["/state/[id]/stability"]
  end
  subgraph s_supply["supply"]
    n98["/supply"]
  end
  subgraph s_training["training"]
    n99["/training"]
  end
  subgraph s_transactions["transactions"]
    n100["/transactions"]
  end
  subgraph s_user["user"]
    n101["/user/[id]"]
    n102["/user/[id]/articles"]
    n103["/user/[id]/career"]
    n104["/user/[id]/karma"]
    n105["/user/[id]/networth"]
    n106["/user/[id]/reputation"]
    n107["/user/richest"]
  end
  subgraph s_visas["visas"]
    n108["/visas"]
  end
  subgraph s_war["war"]
    n109["/war"]
    n110["/war/[id]"]
    n111["/war/corps"]
  end
  subgraph s_welcome["welcome"]
    n112["/welcome"]
    n113["/welcome/create"]
    n114["/welcome/region"]
  end
  subgraph layouts["layouts (wrap every page under them)"]
    n115["layout /"]
    n116["layout /(authenticated)"]
    n117["layout /(authenticated)/(dock)"]
    n118["layout /(authenticated)/(fullscreen)/welcome"]
    n119["layout /(unauthenticated)/about"]
    n120["layout /admin"]
    n121["layout /docs"]
  end
  n72 --> n5
  n72 --> n13
  n72 --> n20
  n72 --> n35
  n72 --> n37
  n72 --> n38
  n72 --> n41
  n72 --> n46
  n72 --> n47
  n72 --> n54
  n72 --> n58
  n72 --> n59
  n72 --> n60
  n72 --> n63
  n72 --> n64
  n72 --> n65
  n72 --> n67
  n72 --> n77
  n72 --> n99
  n72 --> n100
  n72 --> n110
  n0 --> n72
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n0 --> n4
  n0 --> n19
  n0 --> n28
  n1 --> n72
  n1 --> n0
  n1 --> n2
  n1 --> n3
  n1 --> n4
  n1 --> n19
  n2 --> n72
  n2 --> n0
  n2 --> n1
  n2 --> n3
  n2 --> n4
  n2 --> n19
  n2 --> n75
  n3 --> n72
  n3 --> n0
  n3 --> n1
  n3 --> n2
  n3 --> n4
  n3 --> n19
  n3 --> n28
  n3 --> n29
  n4 --> n72
  n4 --> n0
  n4 --> n1
  n4 --> n2
  n4 --> n3
  n4 --> n19
  n4 --> n75
  n5 --> n6
  n5 --> n7
  n5 --> n8
  n5 --> n9
  n5 --> n10
  n5 --> n40
  n5 --> n41
  n5 --> n42
  n5 --> n43
  n6 --> n5
  n7 --> n5
  n7 --> n10
  n8 --> n5
  n10 --> n5
  n12 --> n72
  n12 --> n2
  n12 --> n4
  n12 --> n19
  n13 --> n67
  n13 --> n77
  n13 --> n99
  n13 --> n107
  n13 --> n110
  n14 --> n15
  n14 --> n107
  n15 --> n16
  n15 --> n35
  n15 --> n77
  n15 --> n107
  n15 --> n110
  n16 --> n15
  n16 --> n107
  n17 --> n14
  n19 --> n72
  n19 --> n0
  n19 --> n1
  n19 --> n2
  n19 --> n3
  n19 --> n4
  n20 --> n21
  n20 --> n22
  n20 --> n23
  n21 --> n20
  n21 --> n107
  n22 --> n20
  n22 --> n54
  n22 --> n58
  n22 --> n107
  n23 --> n20
  n23 --> n107
  n24 --> n70
  n24 --> n77
  n25 --> n26
  n25 --> n107
  n26 --> n32
  n26 --> n39
  n26 --> n65
  n26 --> n77
  n26 --> n107
  n27 --> n25
  n27 --> n67
  n28 --> n72
  n28 --> n3
  n28 --> n19
  n28 --> n29
  n28 --> n37
  n28 --> n99
  n29 --> n72
  n29 --> n3
  n29 --> n19
  n29 --> n28
  n30 --> n39
  n31 --> n26
  n31 --> n39
  n31 --> n67
  n31 --> n107
  n32 --> n26
  n32 --> n39
  n32 --> n65
  n33 --> n72
  n33 --> n77
  n35 --> n107
  n36 --> n13
  n36 --> n30
  n36 --> n37
  n36 --> n53
  n36 --> n67
  n36 --> n107
  n37 --> n13
  n37 --> n36
  n37 --> n67
  n37 --> n77
  n37 --> n99
  n38 --> n25
  n38 --> n26
  n38 --> n39
  n39 --> n38
  n39 --> n107
  n40 --> n20
  n40 --> n107
  n41 --> n20
  n41 --> n40
  n41 --> n42
  n41 --> n44
  n41 --> n46
  n41 --> n107
  n42 --> n41
  n42 --> n43
  n42 --> n46
  n42 --> n107
  n43 --> n42
  n43 --> n107
  n44 --> n41
  n44 --> n42
  n44 --> n58
  n44 --> n107
  n45 --> n44
  n45 --> n58
  n45 --> n107
  n46 --> n42
  n46 --> n43
  n46 --> n44
  n46 --> n107
  n47 --> n48
  n47 --> n59
  n48 --> n39
  n48 --> n49
  n48 --> n60
  n48 --> n63
  n48 --> n107
  n49 --> n48
  n49 --> n63
  n50 --> n47
  n51 --> n39
  n51 --> n52
  n51 --> n53
  n52 --> n39
  n52 --> n51
  n52 --> n53
  n53 --> n72
  n53 --> n39
  n53 --> n51
  n53 --> n77
  n54 --> n58
  n54 --> n107
  n55 --> n20
  n55 --> n35
  n55 --> n39
  n55 --> n56
  n55 --> n57
  n55 --> n77
  n55 --> n91
  n55 --> n107
  n56 --> n58
  n56 --> n107
  n57 --> n58
  n57 --> n107
  n58 --> n39
  n58 --> n54
  n59 --> n41
  n59 --> n47
  n59 --> n48
  n59 --> n60
  n59 --> n63
  n59 --> n107
  n60 --> n48
  n60 --> n61
  n60 --> n107
  n61 --> n63
  n63 --> n41
  n63 --> n47
  n63 --> n48
  n63 --> n59
  n63 --> n60
  n63 --> n107
  n64 --> n75
  n65 --> n25
  n65 --> n26
  n65 --> n32
  n65 --> n38
  n65 --> n39
  n65 --> n67
  n65 --> n100
  n66 --> n67
  n67 --> n13
  n67 --> n30
  n67 --> n32
  n67 --> n36
  n67 --> n39
  n67 --> n58
  n67 --> n68
  n67 --> n69
  n67 --> n70
  n67 --> n71
  n67 --> n77
  n67 --> n107
  n67 --> n110
  n68 --> n38
  n68 --> n39
  n68 --> n67
  n69 --> n39
  n69 --> n67
  n69 --> n94
  n70 --> n24
  n70 --> n67
  n70 --> n77
  n70 --> n107
  n71 --> n67
  n71 --> n107
  n73 --> n74
  n74 --> n73
  n75 --> n72
  n75 --> n0
  n75 --> n19
  n75 --> n34
  n75 --> n64
  n76 --> n33
  n76 --> n77
  n76 --> n107
  n77 --> n14
  n77 --> n15
  n77 --> n35
  n77 --> n36
  n77 --> n51
  n77 --> n53
  n77 --> n58
  n77 --> n78
  n77 --> n79
  n77 --> n80
  n77 --> n81
  n77 --> n82
  n77 --> n83
  n77 --> n85
  n77 --> n86
  n77 --> n87
  n77 --> n89
  n77 --> n91
  n77 --> n92
  n77 --> n95
  n77 --> n96
  n77 --> n97
  n77 --> n107
  n77 --> n108
  n77 --> n110
  n78 --> n38
  n78 --> n67
  n78 --> n77
  n78 --> n88
  n78 --> n107
  n79 --> n67
  n79 --> n77
  n80 --> n69
  n80 --> n77
  n80 --> n94
  n81 --> n77
  n81 --> n107
  n82 --> n77
  n82 --> n78
  n82 --> n84
  n82 --> n88
  n82 --> n94
  n83 --> n56
  n83 --> n58
  n83 --> n77
  n83 --> n87
  n83 --> n107
  n84 --> n80
  n84 --> n82
  n85 --> n77
  n86 --> n15
  n86 --> n77
  n87 --> n77
  n87 --> n107
  n88 --> n77
  n88 --> n82
  n89 --> n77
  n89 --> n90
  n89 --> n107
  n90 --> n89
  n90 --> n107
  n91 --> n58
  n91 --> n67
  n91 --> n77
  n91 --> n83
  n91 --> n93
  n91 --> n94
  n91 --> n107
  n92 --> n77
  n92 --> n85
  n93 --> n67
  n93 --> n91
  n93 --> n107
  n94 --> n39
  n94 --> n91
  n95 --> n67
  n95 --> n77
  n96 --> n71
  n96 --> n77
  n97 --> n77
  n97 --> n79
  n97 --> n92
  n99 --> n37
  n99 --> n39
  n100 --> n107
  n101 --> n15
  n101 --> n23
  n101 --> n26
  n101 --> n28
  n101 --> n37
  n101 --> n39
  n101 --> n48
  n101 --> n54
  n101 --> n58
  n101 --> n67
  n101 --> n75
  n101 --> n77
  n101 --> n99
  n101 --> n102
  n101 --> n103
  n101 --> n104
  n101 --> n105
  n101 --> n106
  n101 --> n108
  n102 --> n48
  n102 --> n60
  n102 --> n63
  n102 --> n107
  n103 --> n48
  n103 --> n58
  n103 --> n77
  n103 --> n105
  n103 --> n107
  n104 --> n63
  n104 --> n107
  n105 --> n107
  n106 --> n67
  n106 --> n107
  n107 --> n105
  n108 --> n76
  n108 --> n77
  n109 --> n37
  n109 --> n99
  n109 --> n110
  n110 --> n13
  n110 --> n37
  n110 --> n67
  n110 --> n77
  n110 --> n107
  n111 --> n37
  n111 --> n39
  n111 --> n99
  n111 --> n109
  n112 --> n113
  n117 -.-> n72
  n117 -.-> n11
  n117 -.-> n18
  n117 -.-> n20
  n117 -.-> n24
  n117 -.-> n30
  n117 -.-> n35
  n117 -.-> n36
  n117 -.-> n37
  n117 -.-> n38
  n117 -.-> n51
  n117 -.-> n59
  n117 -.-> n60
  n117 -.-> n65
  n117 -.-> n73
  n117 -.-> n98
  n117 -.-> n99
  n118 -.-> n112
  n118 -.-> n113
  n118 -.-> n114
  n120 -.-> n5
  n120 -.-> n6
  n120 -.-> n7
  n120 -.-> n8
  n120 -.-> n10
  n121 -.-> n72
  n121 -.-> n28
  n121 -.-> n29
```
