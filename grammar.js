module.exports = grammar({
  name: 'shards',

  extras: $ => [
    /\s/,
    $.comment,
    ',', // Commas are optional whitespace in Shards
  ],

  conflicts: $ => [
    [$.shard, $.param_name],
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
    shard: $ => seq(
      $.upp_iden,
      optional($.params)
    ),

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
      /[A-Z_][A-Z0-9_.-!]*/,
      ':',
      /(?!:)/ // Negative lookahead for ::
    )),

    // Shards blocks {...}
    shards: $ => seq(
      '{',
      repeat($._statement),
      '}'
    ),

    // All literal types
    literal: $ => choice(
      $.string,
      $.float_vector,
      $.int_vector,
      $.number,
      $.hex_number,
      $.boolean,
      $.null,
      $.sequence,
      $.table,
    ),

    // String literals
    string: $ => /"(?:\\.|[^\\"])*"/,

    // Float vectors
    float_vector: $ => seq(
      /@f[234]/,
      '(',
      optional(seq(
        $.number,
        repeat(seq(/\s+/, $.number))
      )),
      ')'
    ),

    // Int vectors
    int_vector: $ => seq(
      /@i[234]/,
      '(',
      optional(seq(
        $.integer,
        repeat(seq(/\s+/, $.integer))
      )),
      ')'
    ),

    // Numbers - supporting both integers and floats
    number: $ => /\d*\.?\d+/,
    integer: $ => /\d+/,
    
    // Hex numbers - hexadecimal literals
    hex_number: $ => /0x[a-fA-F0-9]+/,

    // Booleans - true/false literals
    boolean: $ => choice('true', 'false'),

    // Null values - none/null literals
    null: $ => choice('none', 'null'),

    // Sequences - [item1 item2 ...]
    sequence: $ => seq(
      '[',
      optional(seq(
        $._expression,
        repeat(seq(/\s+/, $._expression))
      )),
      ']'
    ),

    // Tables - JSON-like {key: value, key2: value2} - MUST have key:value structure
    table: $ => prec(2, seq(
      '{',
      $.table_entry,
      repeat(seq(optional(','), $.table_entry)),
      '}'
    )),

    table_entry: $ => seq(
      choice($.identifier, $.string),
      ':',
      $._expression
    ),

    // Built-in decorators
    decorator: $ => /@[a-z][a-zA-Z0-9-]*/,

    // Type definitions for @type declarations
    type_definition: $ => seq(
      '{',
      optional(seq(
        $.type_field,
        repeat(seq(/\s+/, $.type_field))
      )),
      '}'
    ),

    type_field: $ => seq(
      $.identifier,
      ':',
      $.type_name
    ),

    // Type names used in type definitions
    type_name: $ => choice(
      'Type::String',
      'Type::Int',
      'Type::Float',
      'Type::Bool',
      'Type::Sequence',
      'Type::Table',
      'Type::None',
    ),

    // Identifiers - lowercase with hyphens, supporting namespaces
    identifier: $ => /[a-z][a-zA-Z0-9-]*(?:\/[a-zA-Z0-9-]+)*/,
  }
});