---
date: 2026-12-27
title:
excerpt:
tags: []
---
In [A reading app for my daughter](/content/posts/a-reading-app-for-my-daughter.md) I discussed how I am building an app for my kid. One interesting piece was the blending component I built. It’s actually a common tool used in phonics called tap-drag-blend. 

The first attempt was this. The letter tiles show up at the top with a slider underneath. The problem here was that my kid merely moved the slider without actually trying to blend the sounds together.

![Pasted image 20261227233120.png](/public/images/pasted-image-20261227233120.png)
No blending

So I added some notches under each tile. The notches serve as visual cues for the kid to say the phonics sound. This was slightly better, but I noticed my kid would often still forget to say the sounds (and focus on moving the slider).

![Pasted image 20261227234757.png](/public/images/pasted-image-20261227234757.png)
Notches as visual cues

I added actual phonics sounds that play when the slider reaches the notches, and the notches light up too. Better, but the sounds were still disjointed. So instead of saying C..A..T, my kid would say "C", "A", "T" individually. The blending wasn't happening.

![v6-drag.gif](/public/images/v6-drag.gif)
Notches that cued sounds on slider

To induce the need to blend the letters, I thought about how to represent the next letter gradually getting closer to the previous and then snapping. It reminded me of a magnetic tiles. So I prompted the agent to have the tiles behave like magnets where moving the previous tile starts to affect the next (even pulling it closer).

![v13-drag 3.gif](/public/images/v13-drag-3.gif)
Tiles exhibiting magnetic properties

This was better, but it didn't give enough time to settle on the letter that the child was dragging before the next tile snapped against it.

To reduce that, we prevented the next tile to move closer toward the previous tile, but wiggle it to suggest that the kid should start to say it.

![v15-drag 1.gif](/public/images/v15-drag-1.gif)
Magnetic tiles, but the next tile doesn't move toward the previous

Much better! Lastly, the last piece of this phonics technique was to say the word together, confidently and fast. That resulted in a slider that popped up after the magnetic tiles combined to form the word. The smooth slider indicates speed.

![read-word.gif](/public/images/read-word.gif)
Magnetic tiles with a slider to encourage saying the whole word

Now, put it all together to build the tried-and-tested phonics component (tap, drag, blend) --

![pan.gif](/public/images/pan.gif)
Tap-Drag-Blend

I had a fun time building this and iterating with my kiddo. I'm happy with the final result and it's actually helped her read and comprehend full words.