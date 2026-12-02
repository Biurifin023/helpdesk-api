export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      const { fieldErrors, formErrors } = parsed.error.flatten();
      return res.status(400).json({
        message: "Dados inválidos",
        errors: fieldErrors,
        formErrors,
      });
    }

    req.body = parsed.data;
    return next();
  };
}

export function validateParams(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.params);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Parâmetros inválidos",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    Object.assign(req.params, parsed.data);
    return next();
  };
}
