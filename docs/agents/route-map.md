# Route map

Every page route in the app and the links between them, generated from the source
(`href` attributes, link template literals and redirect targets in route files and the
components they import). Dynamic segments keep their pattern (`[id]`); a link with a
runtime value such as `/state/{id}` is matched to the route it resolves to.

- **114 page routes**, **7 layouts**, **435 edges**.
- Solid arrows are links between pages; dashed arrows come from a layout (the app
  shell: rail, top bar, dock), so they are available on every page under it.
- Phones show only the six dock entries plus the More sheet; the dock layout marks
  which destinations the bottom bar keeps.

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
  end
  subgraph s_settings["settings"]
    n74["/settings"]
  end
  subgraph s_state["state"]
    n75["/state"]
    n76["/state/[id]"]
    n77["/state/[id]/budget"]
    n78["/state/[id]/civilians"]
    n79["/state/[id]/construction"]
    n80["/state/[id]/debt"]
    n81["/state/[id]/economy"]
    n82["/state/[id]/election/[electionId]"]
    n83["/state/[id]/energy"]
    n84["/state/[id]/energyusage"]
    n85["/state/[id]/foreign-affairs"]
    n86["/state/[id]/history"]
    n87["/state/[id]/market"]
    n88["/state/[id]/ministry"]
    n89["/state/[id]/ministry/[ministry]"]
    n90["/state/[id]/parliament"]
    n91["/state/[id]/power"]
    n92["/state/[id]/proposal"]
    n93["/state/[id]/proposal/create"]
    n94["/state/[id]/region"]
    n95["/state/[id]/residents"]
    n96["/state/[id]/stability"]
  end
  subgraph s_supply["supply"]
    n97["/supply"]
  end
  subgraph s_training["training"]
    n98["/training"]
  end
  subgraph s_transactions["transactions"]
    n99["/transactions"]
  end
  subgraph s_user["user"]
    n100["/user/[id]"]
    n101["/user/[id]/articles"]
    n102["/user/[id]/career"]
    n103["/user/[id]/karma"]
    n104["/user/[id]/networth"]
    n105["/user/[id]/reputation"]
    n106["/user/richest"]
  end
  subgraph s_visas["visas"]
    n107["/visas"]
  end
  subgraph s_war["war"]
    n108["/war"]
    n109["/war/[id]"]
    n110["/war/corps"]
  end
  subgraph s_welcome["welcome"]
    n111["/welcome"]
    n112["/welcome/create"]
    n113["/welcome/region"]
  end
  subgraph layouts["layouts (wrap every page under them)"]
    n114["layout /"]
    n115["layout /(authenticated)"]
    n116["layout /(authenticated)/(dock)"]
    n117["layout /(authenticated)/(fullscreen)/welcome"]
    n118["layout /(unauthenticated)/about"]
    n119["layout /admin"]
    n120["layout /docs"]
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
  n72 --> n76
  n72 --> n98
  n72 --> n99
  n72 --> n109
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
  n2 --> n74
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
  n4 --> n74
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
  n13 --> n76
  n13 --> n98
  n13 --> n106
  n13 --> n109
  n14 --> n15
  n14 --> n106
  n15 --> n16
  n15 --> n35
  n15 --> n76
  n15 --> n106
  n15 --> n109
  n16 --> n15
  n16 --> n106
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
  n21 --> n106
  n22 --> n20
  n22 --> n54
  n22 --> n58
  n22 --> n106
  n23 --> n20
  n23 --> n106
  n24 --> n70
  n24 --> n76
  n25 --> n26
  n25 --> n106
  n26 --> n32
  n26 --> n39
  n26 --> n65
  n26 --> n76
  n26 --> n106
  n27 --> n25
  n27 --> n67
  n28 --> n72
  n28 --> n3
  n28 --> n19
  n28 --> n29
  n28 --> n37
  n28 --> n98
  n29 --> n72
  n29 --> n3
  n29 --> n19
  n29 --> n28
  n30 --> n39
  n31 --> n26
  n31 --> n39
  n31 --> n67
  n31 --> n106
  n32 --> n26
  n32 --> n39
  n32 --> n65
  n33 --> n72
  n33 --> n76
  n35 --> n106
  n36 --> n13
  n36 --> n30
  n36 --> n37
  n36 --> n53
  n36 --> n67
  n36 --> n106
  n37 --> n13
  n37 --> n36
  n37 --> n67
  n37 --> n76
  n37 --> n98
  n38 --> n25
  n38 --> n26
  n38 --> n39
  n39 --> n38
  n39 --> n106
  n40 --> n20
  n40 --> n106
  n41 --> n20
  n41 --> n40
  n41 --> n42
  n41 --> n44
  n41 --> n46
  n41 --> n106
  n42 --> n41
  n42 --> n43
  n42 --> n46
  n42 --> n106
  n43 --> n42
  n43 --> n106
  n44 --> n41
  n44 --> n42
  n44 --> n58
  n44 --> n106
  n45 --> n44
  n45 --> n58
  n45 --> n106
  n46 --> n42
  n46 --> n43
  n46 --> n44
  n46 --> n106
  n47 --> n48
  n47 --> n59
  n48 --> n39
  n48 --> n49
  n48 --> n60
  n48 --> n63
  n48 --> n106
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
  n53 --> n76
  n54 --> n58
  n54 --> n106
  n55 --> n20
  n55 --> n35
  n55 --> n39
  n55 --> n56
  n55 --> n57
  n55 --> n76
  n55 --> n90
  n55 --> n106
  n56 --> n58
  n56 --> n106
  n57 --> n58
  n57 --> n106
  n58 --> n39
  n58 --> n54
  n59 --> n41
  n59 --> n47
  n59 --> n48
  n59 --> n60
  n59 --> n63
  n59 --> n106
  n60 --> n48
  n60 --> n61
  n60 --> n106
  n61 --> n63
  n63 --> n41
  n63 --> n47
  n63 --> n48
  n63 --> n59
  n63 --> n60
  n63 --> n106
  n64 --> n74
  n65 --> n25
  n65 --> n26
  n65 --> n32
  n65 --> n38
  n65 --> n39
  n65 --> n67
  n65 --> n99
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
  n67 --> n76
  n67 --> n106
  n67 --> n109
  n68 --> n38
  n68 --> n39
  n68 --> n67
  n69 --> n39
  n69 --> n67
  n69 --> n93
  n70 --> n24
  n70 --> n67
  n70 --> n76
  n70 --> n106
  n71 --> n67
  n71 --> n106
  n74 --> n72
  n74 --> n0
  n74 --> n19
  n74 --> n34
  n74 --> n64
  n75 --> n33
  n75 --> n76
  n75 --> n106
  n76 --> n14
  n76 --> n15
  n76 --> n35
  n76 --> n36
  n76 --> n51
  n76 --> n53
  n76 --> n58
  n76 --> n77
  n76 --> n78
  n76 --> n79
  n76 --> n80
  n76 --> n81
  n76 --> n82
  n76 --> n84
  n76 --> n85
  n76 --> n86
  n76 --> n88
  n76 --> n90
  n76 --> n91
  n76 --> n94
  n76 --> n95
  n76 --> n96
  n76 --> n106
  n76 --> n107
  n76 --> n109
  n77 --> n38
  n77 --> n67
  n77 --> n76
  n77 --> n87
  n77 --> n106
  n78 --> n67
  n78 --> n76
  n79 --> n69
  n79 --> n76
  n79 --> n93
  n80 --> n76
  n80 --> n106
  n81 --> n76
  n81 --> n77
  n81 --> n83
  n81 --> n87
  n81 --> n93
  n82 --> n56
  n82 --> n58
  n82 --> n76
  n82 --> n86
  n82 --> n106
  n83 --> n79
  n83 --> n81
  n84 --> n76
  n85 --> n15
  n85 --> n76
  n86 --> n76
  n86 --> n106
  n87 --> n76
  n87 --> n81
  n88 --> n76
  n88 --> n89
  n88 --> n106
  n89 --> n88
  n89 --> n106
  n90 --> n58
  n90 --> n67
  n90 --> n76
  n90 --> n82
  n90 --> n92
  n90 --> n93
  n90 --> n106
  n91 --> n76
  n91 --> n84
  n92 --> n67
  n92 --> n90
  n92 --> n106
  n93 --> n39
  n93 --> n90
  n94 --> n67
  n94 --> n76
  n95 --> n71
  n95 --> n76
  n96 --> n76
  n96 --> n78
  n96 --> n91
  n98 --> n37
  n98 --> n39
  n99 --> n106
  n100 --> n15
  n100 --> n23
  n100 --> n26
  n100 --> n28
  n100 --> n37
  n100 --> n39
  n100 --> n48
  n100 --> n54
  n100 --> n58
  n100 --> n67
  n100 --> n74
  n100 --> n76
  n100 --> n98
  n100 --> n101
  n100 --> n102
  n100 --> n103
  n100 --> n104
  n100 --> n105
  n100 --> n107
  n101 --> n48
  n101 --> n60
  n101 --> n63
  n101 --> n106
  n102 --> n48
  n102 --> n58
  n102 --> n76
  n102 --> n104
  n102 --> n106
  n103 --> n63
  n103 --> n106
  n104 --> n106
  n105 --> n67
  n105 --> n106
  n106 --> n104
  n107 --> n75
  n107 --> n76
  n108 --> n37
  n108 --> n98
  n108 --> n109
  n109 --> n13
  n109 --> n37
  n109 --> n67
  n109 --> n76
  n109 --> n106
  n110 --> n37
  n110 --> n39
  n110 --> n98
  n110 --> n108
  n111 --> n112
  n116 -.-> n72
  n116 -.-> n11
  n116 -.-> n18
  n116 -.-> n20
  n116 -.-> n24
  n116 -.-> n30
  n116 -.-> n35
  n116 -.-> n36
  n116 -.-> n37
  n116 -.-> n38
  n116 -.-> n51
  n116 -.-> n59
  n116 -.-> n60
  n116 -.-> n65
  n116 -.-> n73
  n116 -.-> n97
  n116 -.-> n98
  n117 -.-> n111
  n117 -.-> n112
  n117 -.-> n113
  n119 -.-> n5
  n119 -.-> n6
  n119 -.-> n7
  n119 -.-> n8
  n119 -.-> n10
  n120 -.-> n72
  n120 -.-> n28
  n120 -.-> n29
```
