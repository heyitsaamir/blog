---
publish: true
date: 2026-12-01
title: How swapped ethernet wires can increase noise
excerpt: "Swapping two wires at a CAT6 jack dropped my speed from 1Gbps to 100Mbps, because twisted pairs only cancel noise when each carries a signal and its mirror."
slug: ethernet-wire-swap
tags: []
---
Ethernet cables transmit data via 4 pairs of twisted wires. The CAT6 wires in my walls were:
1. Blue / Blue-white
2. Green / Green-white
3. Brown / Brown-white
4. Orange / Orange-white

If at the jack or the patch panel, any of these get swapped, that can destroy your speed. For me, the Blue-white and Green-white were swapped, and I saw my speeds dip from 1Gbps to 100Mbps.

Basically, the end result ended up being this:
![Pasted image 20261201213120.png](/public/images/pasted-image-20261201213120.png)

Each wired pair caries the signal and the mirror image in two physical wires. They are twisted together so the noise gets cancelled out. But when the signals get swapped at the jack, the data is no longer being cancelled out since the paired wire is no longer carrying the mirrored signal -- it's carrying a completely different signal. This results in a noisy signal by the time you get it at the computer.

To fix, you need to correct the swapped wires and pair them back up with the their mirrored counterpart.

![IMG_1509.jpeg](/public/images/img_1509.jpeg)
Notice how the wires were swapped?