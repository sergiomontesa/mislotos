/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  darkMode: "media", // Dark mode automático según preferencia del sistema
  theme: {
    extend: {
      colors: {
        // Paleta navideña elegante - modo claro
        navidad: {
          50: "#fffbf0",
          100: "#f7e7ce",
          200: "#e4c4a8",
          300: "#d1a88c",
          400: "#b48064",
          500: "#9c6a4a",
          600: "#704d38",
          700: "#50382e",
          800: "#382820",
          900: "#241814",
        },
        // Modo oscuro - colores navideña adaptados
        "navidad-dark": {
          50: "#241814",
          100: "#382820",
          200: "#50382e",
          300: "#704d38",
          400: "#9c6a4a",
          500: "#b48064",
          600: "#e4c4a8",
          700: "#f7e7ce",
          800: "#fffbf0",
          900: "#ffffff",
        },
        // Fondo principal
        bg: {
          light: "#faf5eb",
          dark: "#241814",
        },
        // Superficies
        surface: {
          light: "#ffffff",
          dark: "#1a1110",
        },
        card: {
          light: "#faf5eb",
          dark: "#2a2220",
        },
        // Acentos
        oro: {
          100: "#FFD700",
          200: "#E6C800",
          300: "#CFA500",
          400: "#B89000",
        },
        plata: {
          100: "#E8E4DC",
          200: "#D1C8C0",
        },
        // Texto
        texto: {
          light: "#241814",
          dark: "#f0e8e6",
        },
        textoSecundario: {
          light: "#6b5b52",
          dark: "#a89995",
        },
        // Estados
        verdePremio: {
          light: "#4a7c59",
          dark: "#68a0a9",
        },
        rojoPremio: {
          light: "#c5413c",
          dark: "#e87a72",
        },
        // Gradientes navideños
        gradienteNavidad: {
          light: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 35%, #a78bfa 100%)",
          dark: "linear-gradient(135deg, #ff6b6b 0%, #5f27cd 35%, #74b9ff 100%)",
        },
      },
      backgroundImage: {
        "navideño-ligth": "linear-gradient(180deg, #fffbf0 0%, #f7e7ce 100%)",
        "navideño-oscuro": "linear-gradient(180deg, #241814 0%, #1a1110 100%)",
        aurora: "linear-gradient(135deg, #ff6b6b 0%, #5f27cd 50%, #74b9ff 100%)",
        "fondo-textura":
          "radial-gradient(at 30% 20%, rgba(255,255,255,0.15) 0%, transparent 50%), radial-gradient(at 70% 80%, rgba(255,107,107,0.1) 0%, transparent 50%)",
      },
      borderRadius: {
        carta: "16px",
        btn: "10px",
        input: "8px",
      },
      boxShadow: {
        suave: "0 4px 20px rgba(0, 0, 0, 0.1)",
        carta: "0 12px 40px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.2)",
        btn: "0 8px 25px rgba(156, 106, 74, 0.4)",
        navideño: "0 0 30px rgba(255, 107, 107, 0.3)",
        input: "0 2px 8px rgba(0, 0, 0, 0.08)",
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        "pulse-slow": "pulse 4s ease-in-out infinite",
        "fade-in": "fadeIn 0.6s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "bounce-gentle": "bounceGentle 2s ease-in-out infinite",
        shimmer: "shimmer 2s ease-in-out infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0) rotate(0deg)" },
          "50%": { transform: "translateY(-20px) rotate(5deg)" },
        },
        fadeIn: {
          "0%": { opacity: 0, transform: "translateY(20px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
        slideUp: {
          "0%": { opacity: 0, transform: "translateY(30px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
        pulseGentle: {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.8 },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
      },
    },
  },
};
