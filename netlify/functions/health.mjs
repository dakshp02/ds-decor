export default async () => {
  return new Response(
    JSON.stringify({
      success: true,
      message: "D's Decoart backend is running."
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json"
      }
    }
  );
};
