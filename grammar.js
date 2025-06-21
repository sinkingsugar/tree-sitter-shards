module.exports = grammar({
  name: 'shards',

  extras: $ => [
    /\s/,
    $.comment,
    ',', // Commas are optional whitespace in Shards
  ],

  conflicts: $ => [
    [$.shard, $.param_name],
    [$.block, $.const_value],
    [$.value, $.const_value],
  ],

  rules: {
    // Program is the root rule matching the .pest grammar
    program: $ => seq(
      repeat($._statement)
    ),

    _statement: $ => choice(
      $.assignment,
      $.pipeline,
    ),

    // Comments - semicolon to end of line
    comment: $ => token(seq(';', /.*/)),

    // Assignment - matches .pest Assignment rule
    assignment: $ => seq(
      optional($.pipeline), // Optional pipeline before assignment
      $.assign_op,
      $.var_name,
      optional('|') // Optional pipe after assignment
    ),

    assign_op: $ => choice('=', '>=', '>>', '>'),

    // Pipeline - core data flow with | operator
    pipeline: $ => seq(
      optional('|'),
      $.block,
      repeat(seq('|', $.block))
    ),

    // Block - matches .pest Block rule
    block: $ => choice(
      $.func,
      $.eval_expr,
      $.expr,
      $.enum,
      $.shard,
      $.take_table,
      $.take_seq,
      $.const_value,
      $.shards,
    ),

    // Function calls with @ prefix
    func: $ => seq(
      '@',
      $.var_name,
      optional($.params)
    ),

    // Eval expressions #(...)
    eval_expr: $ => seq('#', $.round_parens),

    // Regular expressions (...)
    expr: $ => $.round_parens,

    // Round parentheses containing sequence
    round_parens: $ => seq('(', repeat($._statement), ')'),

    // Shard calls - uppercase identifiers with optional params
    shard: $ => prec.right(seq(
      $.upp_iden,
      optional($.params)
    )),

    // Parameters in parentheses
    params: $ => seq(
      '(',
      repeat($.param),
      ')'
    ),

    // Individual parameter
    param: $ => seq(
      optional($.param_name),
      $.value
    ),

    // Parameter name - uppercase identifier with colon (atomic)
    param_name: $ => token(seq(
      /[A-Z_][A-Z0-9_!.-]*/,
      ':'
    )),

    // Shards blocks {...}
    shards: $ => seq(
      '{',
      repeat($._statement),
      '}'
    ),

    // Take table - var:key:key...
    take_table: $ => seq(
      $.var_name,
      repeat1(seq(':', $.iden))
    ),

    // Take sequence - var:index:index...
    take_seq: $ => seq(
      $.var_name,
      repeat1(seq(':', $.integer))
    ),

    // Value - matches .pest Value rule
    value: $ => choice(
      $.take_table,
      $.take_seq,
      $.const_value,
      $.shard,
      $.enum,
      $.shards,
      $.eval_expr,
      $.expr,
      $.func,
    ),

    // Const value - matches .pest ConstValue rule
    const_value: $ => choice(
      $.none,
      $.boolean,
      $.var_name,
      $.number,
      $.string,
      $.seq,
      $.table,
      $.enum,
    ),

    // All literal types
    none: $ => choice('none', 'null'),
    boolean: $ => choice('true', 'false'),

    // Numbers - supporting integers, floats, and hex
    number: $ => choice(
      $.hexadecimal,
      $.float,
      $.integer,
    ),

    hexadecimal: $ => token(seq('0x', /[0-9a-fA-F]+/)),
    float: $ => token(seq(
      optional(choice('+', '-', '~')),
      /\d+/,
      '.',
      /\d+/
    )),
    integer: $ => token(seq(
      optional(choice('+', '-', '~')),
      /\d+/
    )),

    // String literals - simple and complex
    string: $ => choice(
      $.simple_string,
      $.complex_string,
    ),

    simple_string: $ => token(seq(
      '"',
      repeat(choice(
        seq('\\', /./),
        /[^"]/
      )),
      '"'
    )),

    complex_string: $ => token(seq(
      '"""',
      repeat(/[^"]/),
      '"""'
    )),

    // Sequences - [item1 item2 ...]
    seq: $ => seq(
      '[',
      repeat($.value),
      ']'
    ),

    // Tables - {key: value key2: value2} - higher precedence than shards
    table: $ => prec(1, seq(
      '{',
      repeat($.table_entry),
      '}'
    )),

    table_entry: $ => seq(
      $.table_key,
      $.value
    ),

    table_key: $ => choice(
      seq($.none, ':'),
      seq($.iden, ':'), // Tree-sitter will handle precedence
      seq($.var_name, ':'),
      seq($.const_value, ':'),
    ),

    // Enums - UPPER::variant
    enum: $ => token(seq(
      /[A-Z][A-Z0-9_]*/,
      '::',
      /[A-Z0-9_]+/
    )),

    // Identifiers
    // Uppercase identifiers for shards and param names
    upp_iden: $ => token(seq(
      optional('_'),
      /[A-Z]/,
      /[A-Z0-9_!.-]*/
    )),

    // General identifiers for table keys etc
    iden: $ => token(seq(
      choice(/[A-Za-z]/, '_', '*'),
      /[A-Z0-9_.-]*/
    )),

    // Variable names - lowercase with namespaces
    var_name: $ => seq(
      $.low_iden,
      repeat(seq('/', $.low_iden))
    ),

    // Lowercase identifiers
    low_iden: $ => token(choice(
      seq(
        optional('_'),
        /[a-z]/,
        /[A-Z0-9_.-]*/
      ),
      seq(
        '$',
        /[A-Z0-9]/,
        /[A-Z0-9_.-]*/
      )
    )),
  }
});