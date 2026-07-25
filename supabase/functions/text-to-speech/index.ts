const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  // CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const elevenLabsKey = Deno.env.get("ELEVENLABS_API_KEY");

    if (!openaiKey && !elevenLabsKey) {
      throw new Error("Neither OPENAI_API_KEY nor ELEVENLABS_API_KEY is configured in Supabase.");
    }

    const { text } = await req.json();
    if (!text) {
      throw new Error("Missing 'text' field in request body.");
    }

    let audioBuffer: ArrayBuffer;

    if (elevenLabsKey) {
      // Use ElevenLabs Text-to-Speech API (Voice ID: Rachel)
      const voiceId = "21m0aTcmFM19Ie1Cg922";
      const apiResponse = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": elevenLabsKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_monolingual_v1"
        })
      });

      if (!apiResponse.ok) {
        const errText = await apiResponse.text();
        throw new Error(`ElevenLabs TTS Error (${apiResponse.status}): ${errText}`);
      }
      audioBuffer = await apiResponse.arrayBuffer();
    } else {
      // Use OpenAI TTS API
      const apiResponse = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openaiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "tts-1",
          input: text,
          voice: "alloy",
          response_format: "mp3"
        })
      });

      if (!apiResponse.ok) {
        const errText = await apiResponse.text();
        throw new Error(`OpenAI TTS Error (${apiResponse.status}): ${errText}`);
      }
      audioBuffer = await apiResponse.arrayBuffer();
    }

    return new Response(audioBuffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.byteLength)
      },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
