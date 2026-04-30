const isImageFile = (file) => String(file?.type || '').toLowerCase().startsWith('image/')

export const extractImageFileFromInput = (
  event,
  {
    maxSizeMb,
    invalidTypeMessage = 'Solo se permiten imagenes',
    tooLargeMessage,
  } = {}
) => {
  const input = event?.target
  const file = input?.files?.[0] || null

  if (input) {
    input.value = ''
  }

  if (!file) {
    return { file: null }
  }

  if (!isImageFile(file)) {
    return { file: null, error: invalidTypeMessage }
  }

  if (Number.isFinite(maxSizeMb) && file.size > maxSizeMb * 1024 * 1024) {
    return {
      file: null,
      error: tooLargeMessage || `La imagen no debe superar ${maxSizeMb}MB`,
    }
  }

  return { file }
}