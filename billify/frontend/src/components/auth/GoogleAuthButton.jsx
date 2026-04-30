const GoogleIcon = () => (
  <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
    <path
      d="M22.501 12.233c0-.78-.069-1.53-.198-2.25H12.26v4.266h5.739a4.91 4.91 0 0 1-2.127 3.223v2.677h3.445c2.017-1.857 3.184-4.596 3.184-7.916Z"
      fill="#4285F4"
    />
    <path
      d="M12.26 22.647c2.88 0 5.295-.954 7.06-2.58l-3.445-2.677c-.954.64-2.173 1.02-3.615 1.02-2.778 0-5.131-1.876-5.97-4.398H2.73v2.761a10.659 10.659 0 0 0 9.53 5.874Z"
      fill="#34A853"
    />
    <path
      d="M6.29 14.012a6.41 6.41 0 0 1-.334-2.012c0-.699.12-1.377.334-2.012V7.227H2.73A10.648 10.648 0 0 0 1.647 12c0 1.72.412 3.35 1.083 4.773l3.56-2.761Z"
      fill="#FBBC04"
    />
    <path
      d="M12.26 5.59c1.566 0 2.972.539 4.079 1.595l3.052-3.052C17.55 2.412 15.14 1.353 12.26 1.353A10.659 10.659 0 0 0 2.73 7.227l3.56 2.761c.839-2.522 3.192-4.398 5.97-4.398Z"
      fill="#EA4335"
    />
  </svg>
)

export default function GoogleAuthButton({
  onClick,
  disabled = false,
  isLoading = false,
  label = 'Continuar con Google',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      className="w-full rounded-xl border-2 border-[#E8E8E8] bg-white px-4 py-3.5 text-[#202020] shadow-sm transition-all duration-200 hover:border-[#FFD100]/70 hover:bg-[#FFFBE6] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="flex items-center justify-center gap-3 font-semibold">
        {isLoading ? (
          <>
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#202020]/20 border-t-[#202020]" />
            <span>Redirigiendo a Google...</span>
          </>
        ) : (
          <>
            <GoogleIcon />
            <span>{label}</span>
          </>
        )}
      </span>
    </button>
  )
}
