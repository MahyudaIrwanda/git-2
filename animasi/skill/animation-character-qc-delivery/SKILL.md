# Animation reference QC and delivery

## Match the reference before any motion

- Say plainly when a reference the user mentions did not arrive with the message. Label any stills built without it as your interpretation and ask for the reference again instead of claiming a match.

- Split the request into what must change and what stays locked, such as camera, positions, colours, movement and style. Apply this gate to a hero object or a scene restyle as well as to a character, and check the stills against both lists point by point.

- Turn the reference into a sketch or blueprint first and build from that sketch instead of guessing proportions from memory.

- Measure the reference before building and write down head size against body height, shoulder width, arm length and resting arm height, leg length, hair shape, outfit shapes and colours, and every prop the character carries.

- Use a supplied model or design as the character only when the user says it is theirs or licensed for the project. Copy only the general style from a third party reference and make the character original.

- Render stills of the built character in the same pose, angle and scale as the reference and place them side by side in one contact sheet.

- Compare the contact sheet yourself before sending anything and check the face, hair, head to body connection, shoulder joints, hand shape and position, arm height, outfit and props one by one.

- Fix the still and compare again when any checked part visibly differs. Do not send an iteration for the user to judge when your own side by side check already shows the mismatch.

- Cover every camera shot in the still set, including the opening frames and the darkest and brightest shots. Check that the subject stays readable against its background in each shot and that smoke, glow and other effects do not cover the subject or the setting, since flaws in unsampled shots only surface after the full render.

- Send the stills for approval before a motion test or a full render whenever the user asked to see images first or set a likeness gate.

- Name the differences that remain when you send the stills and never claim the result is identical or fully matched before the user has judged it.

## Prove the character is alive in a short test

- Run a short motion test in the real setting before rendering a full episode and keep the test short enough to redo cheaply.

- Check sampled frames from the test for stiff arms, arms held too high, broken shoulder connections, sliding feet, frozen hands and a head that never moves.

- Give every speaking character a face that changes with the line and a mouth driven by that speaker's own audio level or by visemes when the rig supports them.

- Sample frames at loud speech, quiet speech and silence and confirm the mouth opens, nearly closes and rests in step with the voice instead of moving at a constant rate.

- Say plainly when lip movement follows audio amplitude rather than phonemes so the user judges the right thing.

- Add small body life such as breathing, weight shift, head tilt and hand gestures that land on the words they underline.

- Check the narration voice on a short sample before generating a full track when the voice is new. Confirm the credit or money cost before generating and ask first when the generation would spend paid credits the user has not approved.

- Stop and offer a simpler style, a supplied model or a pause when repeated iterations still fail the likeness or stiffness check. Do not keep sending near identical failures.

## Render without repeating known failures

- Verify the first rendered frames as soon as they exist and stop the render when they are blank, black or missing the character instead of waiting for the full run to fail.

- Serve a three.js or other ES module scene over a local HTTP server in headless and CI renders. Loading the scene from a file URL blocks its modules and produces blank frames.

- Fetch large vendor libraries inside a CI workflow instead of pushing them through a tool with argument size limits.

- Check whether the connected GitHub access may edit workflow files before promising a CI render. Ask the user to add the workflow file once when the access cannot write it, then trigger later runs by pushing the scene files.

- Keep private files and tokens out of a public repository used for rendering.

- Report progress at every stage change during a long render and answer a progress check with the current stage, frames done against total frames, elapsed time and the next step. Base any time estimate on the observed frame rate and label it as an estimate.

- Treat an earlier render benchmark as invalid once the scene gains a heavy layer such as inverted hull outlines or toon shading across the whole scene. Warn that the render may take several times longer than the benchmark and update the estimate from the running job instead of repeating the old number.

- Acknowledge a repeated or duplicate request in one line and keep the running work going instead of starting a second copy.

## Deliver so the video plays

- Verify the finished file with `ffprobe` for duration, resolution, frame rate and audio streams and look at a contact sheet of sampled frames before delivery.

- Send a lightweight preview and a direct download link for the full quality file in the same message as the delivery note. Do not wait for the user to report that the chat player will not play the video.

- State the link expiry date and time when the hosting gives one and keep the previous version available until the user accepts the new one.

- Deliver without asking for approval again when the user already authorised direct delivery of finished videos and the quality gates above have passed.

- Summarise what changed in this version, what you checked yourself and what still differs from the reference or the request.

## Available connectors

- [GitHub](/opt/hatch/connectors/github/CONNECTOR.md) for repositories and files that can trigger a CI render.

- [ElevenLabs](/opt/hatch/connectors/elevenlabs/CONNECTOR.md) for checking what voice work the connected account supports before promising generated narration.

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Alternatives for better results

- Ask the user for their own model file when procedural building keeps missing the reference. Adding fingers, expressions or a rig to a supplied model usually beats rebuilding the character from primitives.

- Offer a flat 2D card style when likeness matters less than expression and timing. Flat characters carry expressions and mouth movement more reliably than stiff primitive 3D figures.

- Render a comparison of two routes at small scale and short duration when the user wants to choose between engines, styles or render locations. Judge both on the same scene, duration and resolution, and report setup time, frame rendering time and total time separately.
